import type {
  StorageFileEntry,
  UploadStorageFileInput,
  UploadStorageFileResult,
} from "../../domain/entities/storage-provider.entity";
import type { IStorageGateway } from "../../domain/interfaces/storage-gateway.interface";

interface DropboxListFolderResponse {
  entries: Array<{
    ".tag": string;
    name: string;
    path_display?: string;
    path_lower?: string;
    size?: number;
  }>;
}

export class DropboxApiGateway implements IStorageGateway {
  readonly providerId = "dropbox" as const;
  readonly providerName = "Dropbox";

  private get accessToken(): string | undefined {
    return process.env.DROPBOX_ACCESS_TOKEN?.trim() || undefined;
  }

  private get refreshToken(): string | undefined {
    return process.env.DROPBOX_REFRESH_TOKEN?.trim() || undefined;
  }

  private get appKey(): string | undefined {
    return process.env.DROPBOX_APP_KEY?.trim() || undefined;
  }

  private get appSecret(): string | undefined {
    return process.env.DROPBOX_APP_SECRET?.trim() || undefined;
  }

  private get rootPath(): string {
    const raw = process.env.DROPBOX_ROOT_PATH?.trim() ?? "";
    if (!raw || raw === "/") return "";
    return raw.startsWith("/") ? raw.replace(/\/+$/, "") : `/${raw.replace(/\/+$/, "")}`;
  }

  isConfigured(): boolean {
    if (this.accessToken) return true;
    return Boolean(this.refreshToken && this.appKey && this.appSecret);
  }

  private resolvePath(relativePath: string): string {
    const clean = relativePath.replace(/^\/+/, "");
    return clean ? `${this.rootPath}/${clean}` : this.rootPath;
  }

  private stripRootPath(fullPath: string): string {
    if (!this.rootPath) return fullPath;
    const lowerFull = fullPath.toLowerCase();
    const lowerRoot = this.rootPath.toLowerCase();
    if (lowerFull === lowerRoot) return "";
    if (lowerFull.startsWith(`${lowerRoot}/`)) {
      return fullPath.slice(this.rootPath.length);
    }
    return fullPath;
  }

  private async getValidToken(): Promise<string> {
    if (this.accessToken) {
      return this.accessToken;
    }

    if (!this.refreshToken || !this.appKey || !this.appSecret) {
      throw new Error("Dropbox credentials are not configured");
    }

    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: this.refreshToken,
      client_id: this.appKey,
      client_secret: this.appSecret,
    });

    const response = await fetch("https://api.dropboxapi.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new Error(`Dropbox token refresh failed (${response.status})`);
    }

    const data = (await response.json()) as { access_token: string };
    return data.access_token;
  }

  async upload(input: UploadStorageFileInput): Promise<UploadStorageFileResult> {
    const token = await this.getValidToken();
    const dropboxPath = this.resolvePath(input.path);

    const response = await fetch("https://content.dropboxapi.com/2/files/upload", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/octet-stream",
        "Dropbox-API-Arg": JSON.stringify({
          path: dropboxPath,
          mode: "overwrite",
          autorename: false,
          mute: true,
        }),
      },
      body: Buffer.from(input.content),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Dropbox upload failed (${response.status}): ${errBody}`);
    }

    const data = (await response.json()) as { path_display?: string; size?: number };
    return {
      path: data.path_display ?? dropboxPath,
      size: data.size ?? input.content.byteLength,
    };
  }

  async list(path: string): Promise<StorageFileEntry[]> {
    const token = await this.getValidToken();
    const dropboxPath = this.resolvePath(path);

    const response = await fetch("https://api.dropboxapi.com/2/files/list_folder", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ path: dropboxPath, recursive: true }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      if (response.status === 409 && errBody.includes("not_found")) {
        return [];
      }
      throw new Error(`Dropbox list failed (${response.status}): ${errBody}`);
    }

    const data = (await response.json()) as DropboxListFolderResponse;
    const normalizedQuery = path.replace(/^\/+|\/+$/g, "").toLowerCase();
    return data.entries
      .map((entry) => {
        const rawPath = entry.path_display ?? entry.path_lower ?? entry.name;
        const stripped = this.stripRootPath(rawPath);
        return {
          name: entry.name,
          path: stripped,
          size: entry.size ?? 0,
          isFolder: entry[".tag"] === "folder",
        };
      })
      .filter((entry) => {
        const clean = entry.path.replace(/^\/+|\/+$/g, "");
        if (!clean) return false;
        if (normalizedQuery && clean.toLowerCase() === normalizedQuery) return false;
        return true;
      });
  }

  async createFolder(path: string): Promise<{ path: string }> {
    const clean = path.replace(/^\/+|\/+$/g, "").trim();
    if (!clean) {
      throw new Error("Folder path is required");
    }

    const token = await this.getValidToken();
    const dropboxPath = this.resolvePath(clean);

    const response = await fetch("https://api.dropboxapi.com/2/files/create_folder_v2", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ path: dropboxPath, autorename: false }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Dropbox create folder failed (${response.status}): ${errBody}`);
    }

    const data = (await response.json()) as {
      metadata?: { path_display?: string; path_lower?: string };
    };
    const createdRaw = data.metadata?.path_display ?? data.metadata?.path_lower ?? dropboxPath;
    const stripped = this.stripRootPath(createdRaw).replace(/^\/+/, "");
    return { path: stripped || clean };
  }

  async download(path: string): Promise<Uint8Array> {
    const token = await this.getValidToken();
    const dropboxPath = this.resolvePath(path);

    const response = await fetch("https://content.dropboxapi.com/2/files/download", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Dropbox-API-Arg": JSON.stringify({ path: dropboxPath }),
      },
    });

    if (!response.ok) {
      throw new Error(`Dropbox download failed (${response.status})`);
    }

    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
  }
}
