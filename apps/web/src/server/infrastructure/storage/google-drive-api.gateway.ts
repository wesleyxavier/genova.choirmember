import { createSign, randomUUID } from "node:crypto";
import type {
  StorageFileEntry,
  UploadStorageFileInput,
  UploadStorageFileResult,
} from "../../domain/entities/storage-provider.entity";
import type { IStorageGateway } from "../../domain/interfaces/storage-gateway.interface";

interface GoogleDriveFileItem {
  id: string;
  name: string;
  size?: string;
  mimeType?: string;
}

interface GoogleDriveListResponse {
  files?: GoogleDriveFileItem[];
}

const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";
const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

export class GoogleDriveApiGateway implements IStorageGateway {
  readonly providerId = "google-drive" as const;
  readonly providerName = "Google Drive";

  private cachedToken: { token: string; expiresAt: number } | null = null;

  private get clientId(): string | undefined {
    return process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() || undefined;
  }

  private get clientSecret(): string | undefined {
    return process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim() || undefined;
  }

  private get refreshToken(): string | undefined {
    return process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim() || undefined;
  }

  private get clientEmail(): string | undefined {
    return process.env.GOOGLE_DRIVE_CLIENT_EMAIL?.trim() || undefined;
  }

  private get privateKey(): string | undefined {
    const raw = process.env.GOOGLE_DRIVE_PRIVATE_KEY?.trim();
    return raw ? raw.replace(/\\n/g, "\n") : undefined;
  }

  private get rootFolderId(): string | undefined {
    return process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined;
  }

  private get hasOAuthCredentials(): boolean {
    return Boolean(this.clientId && this.clientSecret && this.refreshToken);
  }

  private get hasServiceAccountCredentials(): boolean {
    return Boolean(this.clientEmail && this.privateKey);
  }

  isConfigured(): boolean {
    return Boolean(
      this.rootFolderId && (this.hasOAuthCredentials || this.hasServiceAccountCredentials)
    );
  }

  private splitPath(rawPath: string): string[] {
    return rawPath
      .split("/")
      .map((segment) => segment.trim())
      .filter(Boolean);
  }

  private escapeDriveQuery(value: string): string {
    return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  private createServiceAccountJwt(clientEmail: string, privateKey: string): string {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const claimSet = Buffer.from(
      JSON.stringify({
        iss: clientEmail,
        scope: DRIVE_SCOPE,
        aud: OAUTH_TOKEN_URL,
        iat: now,
        exp: now + 3600,
      })
    ).toString("base64url");

    const signingInput = `${header}.${claimSet}`;
    const signer = createSign("RSA-SHA256");
    signer.update(signingInput);
    signer.end();
    const signature = signer.sign(privateKey, "base64url");

    return `${signingInput}.${signature}`;
  }

  private async getValidToken(): Promise<string> {
    if (this.cachedToken && Date.now() < this.cachedToken.expiresAt - 60_000) {
      return this.cachedToken.token;
    }

    if (!this.rootFolderId) {
      throw new Error("Google Drive credentials are not configured");
    }

    let body: URLSearchParams;
    if (this.clientId && this.clientSecret && this.refreshToken) {
      body = new URLSearchParams({
        grant_type: "refresh_token",
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: this.refreshToken,
      });
    } else if (this.clientEmail && this.privateKey) {
      const assertion = this.createServiceAccountJwt(this.clientEmail, this.privateKey);
      body = new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      });
    } else {
      throw new Error("Google Drive credentials are not configured");
    }

    const response = await fetch(OAUTH_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Google Drive token exchange failed (${response.status}): ${errBody}`);
    }

    const data = (await response.json()) as { access_token: string; expires_in?: number };
    this.cachedToken = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    };

    return data.access_token;
  }

  private async findChildByName(
    token: string,
    parentId: string,
    name: string,
    folderOnly?: boolean
  ): Promise<GoogleDriveFileItem | null> {
    const escapedName = this.escapeDriveQuery(name);
    const escapedParent = this.escapeDriveQuery(parentId);
    let query = `name = '${escapedName}' and '${escapedParent}' in parents and trashed = false`;

    if (folderOnly === true) {
      query += ` and mimeType = '${FOLDER_MIME_TYPE}'`;
    } else if (folderOnly === false) {
      query += ` and mimeType != '${FOLDER_MIME_TYPE}'`;
    }

    const url = `${DRIVE_FILES_API}?q=${encodeURIComponent(query)}&fields=files(id,name,size,mimeType)&supportsAllDrives=true&includeItemsFromAllDrives=true&pageSize=1`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error(`Google Drive query failed (${response.status})`);
    }

    const data = (await response.json()) as GoogleDriveListResponse;
    return data.files?.[0] ?? null;
  }

  private async createDriveFolder(token: string, parentId: string, name: string): Promise<string> {
    const response = await fetch(`${DRIVE_FILES_API}?fields=id&supportsAllDrives=true`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        mimeType: FOLDER_MIME_TYPE,
        parents: [parentId],
      }),
    });

    if (!response.ok) {
      throw new Error(`Google Drive folder creation failed (${response.status})`);
    }

    const data = (await response.json()) as { id: string };
    return data.id;
  }

  private async resolveOrCreateFolderPath(
    token: string,
    folderSegments: string[]
  ): Promise<string> {
    if (!this.rootFolderId) {
      throw new Error("Google Drive root folder ID is not configured");
    }

    let currentFolderId = this.rootFolderId;
    for (const segment of folderSegments) {
      const existing = await this.findChildByName(token, currentFolderId, segment, true);
      if (existing) {
        currentFolderId = existing.id;
      } else {
        currentFolderId = await this.createDriveFolder(token, currentFolderId, segment);
      }
    }

    return currentFolderId;
  }

  private async resolveFolderPath(
    token: string,
    folderSegments: string[]
  ): Promise<string | null> {
    if (!this.rootFolderId) {
      throw new Error("Google Drive root folder ID is not configured");
    }

    let currentFolderId = this.rootFolderId;
    for (const segment of folderSegments) {
      const existing = await this.findChildByName(token, currentFolderId, segment, true);
      if (!existing) {
        return null;
      }
      currentFolderId = existing.id;
    }

    return currentFolderId;
  }

  private buildMultipartBody(
    boundary: string,
    metadata: Record<string, unknown>,
    content: Uint8Array
  ): ArrayBuffer {
    const metadataPart = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
      "utf-8"
    );
    const closingPart = Buffer.from(`\r\n--${boundary}--`, "utf-8");
    const combined = Buffer.concat([metadataPart, Buffer.from(content), closingPart]);
    return combined.buffer.slice(
      combined.byteOffset,
      combined.byteOffset + combined.byteLength
    ) as ArrayBuffer;
  }

  async upload(input: UploadStorageFileInput): Promise<UploadStorageFileResult> {
    const segments = this.splitPath(input.path);
    if (segments.length === 0) {
      throw new Error("Storage path is required");
    }

    const fileName = segments[segments.length - 1];
    const folderSegments = segments.slice(0, -1);
    const token = await this.getValidToken();
    const parentId = await this.resolveOrCreateFolderPath(token, folderSegments);
    const existingFile = await this.findChildByName(token, parentId, fileName, false);

    const boundary = `choirmember-${randomUUID()}`;
    const metadata = existingFile ? { name: fileName } : { name: fileName, parents: [parentId] };
    const body = this.buildMultipartBody(boundary, metadata, input.content);

    const url = existingFile
      ? `${DRIVE_UPLOAD_API}/${existingFile.id}?uploadType=multipart&fields=id,name,size&supportsAllDrives=true`
      : `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,size&supportsAllDrives=true`;

    const response = await fetch(url, {
      method: existingFile ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Google Drive upload failed (${response.status}): ${errBody}`);
    }

    const data = (await response.json()) as { size?: string };
    return {
      path: segments.join("/"),
      size: data.size ? Number(data.size) : input.content.byteLength,
    };
  }

  private async listFolderRecursive(
    token: string,
    folderId: string,
    prefixSegments: string[],
    depth: number,
    results: StorageFileEntry[]
  ): Promise<void> {
    if (depth > 5) {
      return;
    }

    const escapedFolderId = this.escapeDriveQuery(folderId);
    const query = `'${escapedFolderId}' in parents and trashed = false`;
    const url = `${DRIVE_FILES_API}?q=${encodeURIComponent(query)}&fields=files(id,name,size,mimeType)&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true`;

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error(`Google Drive list failed (${response.status})`);
    }

    const data = (await response.json()) as GoogleDriveListResponse;
    for (const file of data.files ?? []) {
      const isFolder = file.mimeType === FOLDER_MIME_TYPE;
      const entryPath = [...prefixSegments, file.name].join("/");

      results.push({
        name: file.name,
        path: entryPath,
        size: file.size ? Number(file.size) : 0,
        isFolder,
      });

      if (isFolder && depth < 5) {
        await this.listFolderRecursive(
          token,
          file.id,
          [...prefixSegments, file.name],
          depth + 1,
          results
        );
      }
    }
  }

  async list(path: string): Promise<StorageFileEntry[]> {
    const token = await this.getValidToken();
    const segments = this.splitPath(path);
    const folderId = await this.resolveFolderPath(token, segments);

    if (!folderId) {
      return [];
    }

    const results: StorageFileEntry[] = [];
    await this.listFolderRecursive(token, folderId, segments, 0, results);
    return results;
  }

  async createFolder(path: string): Promise<{ path: string }> {
    const segments = this.splitPath(path);
    if (segments.length === 0) {
      throw new Error("Folder path is required");
    }

    const token = await this.getValidToken();
    await this.resolveOrCreateFolderPath(token, segments);
    return { path: segments.join("/") };
  }

  async download(path: string): Promise<Uint8Array> {
    const segments = this.splitPath(path);
    if (segments.length === 0) {
      throw new Error("Storage path is required");
    }

    const fileName = segments[segments.length - 1];
    const folderSegments = segments.slice(0, -1);
    const token = await this.getValidToken();
    const parentId = await this.resolveFolderPath(token, folderSegments);

    if (!parentId) {
      throw new Error(`Google Drive file not found: ${path}`);
    }

    const file = await this.findChildByName(token, parentId, fileName, false);
    if (!file) {
      throw new Error(`Google Drive file not found: ${path}`);
    }

    const url = `${DRIVE_FILES_API}/${file.id}?alt=media&supportsAllDrives=true`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error(`Google Drive download failed (${response.status})`);
    }

    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
  }
}
