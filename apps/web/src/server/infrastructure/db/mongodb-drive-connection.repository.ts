import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";
import type { Collection } from "mongodb";
import type { DriveConnection } from "@/shared/domain/entities/choir";
import { getMongoCollection } from "./mongodb.client";

const AES_ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;

function resolveEncryptionKey(keyOverride?: string): Buffer {
  const raw = (keyOverride ?? process.env.TOKEN_ENC_KEY)?.trim();
  if (!raw) {
    throw new Error("TOKEN_ENC_KEY environment variable is not configured");
  }

  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }

  return createHash("sha256").update(raw, "utf8").digest();
}

export function encryptRefreshToken(
  plainToken: string,
  keyOverride?: string
): string {
  const key = resolveEncryptionKey(keyOverride);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(AES_ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainToken, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptRefreshToken(
  encryptedToken: string,
  keyOverride?: string
): string {
  const parts = encryptedToken.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted token format");
  }

  const [ivHex, authTagHex, cipherHex] = parts;
  const key = resolveEncryptionKey(keyOverride);
  const decipher = createDecipheriv(
    AES_ALGORITHM,
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function toDriveConnection(
  doc: DriveConnection & { _id?: unknown }
): DriveConnection {
  const { _id: _omitId, ...rest } = doc;
  return rest;
}

export class MongoDriveConnectionRepository {
  constructor(
    private readonly collectionProvider: () => Promise<
      Collection<DriveConnection>
    > = () => getMongoCollection<DriveConnection>("driveConnections"),
    private readonly keyOverride?: string
  ) {}

  async findByChoirAndProvider(
    choirId: string,
    provider: DriveConnection["provider"]
  ): Promise<DriveConnection | null> {
    const col = await this.collectionProvider();
    const doc = await col.findOne({ choirId, provider });
    return doc ? toDriveConnection(doc) : null;
  }

  async saveWithPlainToken(input: {
    id?: string;
    choirId: string;
    provider: DriveConnection["provider"];
    accountEmail?: string;
    rootFolderId?: string;
    refreshToken: string;
    expiresAt?: string | null;
  }): Promise<DriveConnection> {
    const col = await this.collectionProvider();
    const existing = await this.findByChoirAndProvider(
      input.choirId,
      input.provider
    );
    const now = new Date().toISOString();

    const record: DriveConnection = {
      id: existing?.id ?? input.id ?? randomUUID(),
      choirId: input.choirId,
      provider: input.provider,
      accountEmail: input.accountEmail,
      rootFolderId: input.rootFolderId,
      refreshTokenEnc: encryptRefreshToken(input.refreshToken, this.keyOverride),
      expiresAt: input.expiresAt ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await col.updateOne(
      { choirId: input.choirId, provider: input.provider },
      { $set: record },
      { upsert: true }
    );

    return record;
  }

  async getDecryptedRefreshToken(
    choirId: string,
    provider: DriveConnection["provider"]
  ): Promise<string | null> {
    const conn = await this.findByChoirAndProvider(choirId, provider);
    if (!conn) return null;
    return decryptRefreshToken(conn.refreshTokenEnc, this.keyOverride);
  }

  async deleteByChoirAndProvider(
    choirId: string,
    provider: DriveConnection["provider"]
  ): Promise<void> {
    const col = await this.collectionProvider();
    await col.deleteOne({ choirId, provider });
  }
}
