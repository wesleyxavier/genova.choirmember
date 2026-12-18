import { Readable } from "node:stream";
import { GridFSBucket, ObjectId, type Db } from "mongodb";
import { getMongoDb } from "@/server/infrastructure/db/mongodb.client";
import type { IStorageUsage } from "@/server/domain/interfaces/storage-usage.interface";
import type {
  IFileStore,
  OpenedFile,
  StoredFile,
} from "@/server/domain/interfaces/file-store.interface";

const KEY_PATTERN = /^[a-f0-9]{24}$/;

export class GridFsFileStore implements IFileStore, IStorageUsage {
  constructor(private readonly dbProvider: () => Promise<Db> = getMongoDb) {}

  private async bucket(): Promise<GridFSBucket> {
    return new GridFSBucket(await this.dbProvider());
  }

  async put(input: {
    content: Uint8Array;
    fileName: string;
    mimeType: string;
  }): Promise<{ key: string; size: number }> {
    const bucket = await this.bucket();
    const stream = bucket.openUploadStream(input.fileName, {
      metadata: { mimeType: input.mimeType },
    });
    try {
      await new Promise<void>((resolve, reject) => {
        stream.once("error", reject);
        stream.once("finish", () => resolve());
        stream.end(Buffer.from(input.content));
      });
    } catch (error) {
      // Remove chunks written before the failure.
      await stream.abort().catch(() => undefined);
      throw error;
    }
    return { key: stream.id.toString(), size: input.content.byteLength };
  }

  async get(key: string): Promise<StoredFile | null> {
    if (!KEY_PATTERN.test(key)) return null;
    const bucket = await this.bucket();
    const id = new ObjectId(key);
    const [info] = await bucket.find({ _id: id }).limit(1).toArray();
    if (!info) return null;

    const chunks: Buffer[] = [];
    for await (const chunk of bucket.openDownloadStream(id)) {
      chunks.push(chunk as Buffer);
    }
    const mimeType =
      typeof info.metadata?.mimeType === "string"
        ? info.metadata.mimeType
        : "application/octet-stream";
    return {
      content: new Uint8Array(Buffer.concat(chunks)),
      fileName: info.filename,
      mimeType,
    };
  }

  async open(key: string): Promise<OpenedFile | null> {
    if (!KEY_PATTERN.test(key)) return null;
    const bucket = await this.bucket();
    const id = new ObjectId(key);
    const [info] = await bucket.find({ _id: id }).limit(1).toArray();
    if (!info) return null;

    return {
      fileName: info.filename,
      mimeType:
        typeof info.metadata?.mimeType === "string"
          ? info.metadata.mimeType
          : "application/octet-stream",
      size: info.length,
      // GridFS takes an exclusive `end`; the interface takes an inclusive one.
      stream: (range) =>
        Readable.toWeb(
          bucket.openDownloadStream(
            id,
            range ? { start: range.start, end: range.end + 1 } : undefined
          )
        ) as unknown as ReadableStream<Uint8Array>,
    };
  }

  async totalBytes(): Promise<number> {
    const db = await this.dbProvider();
    const [row] = await db
      .collection("fs.files")
      .aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: "$length" } } }])
      .toArray();
    return row?.total ?? 0;
  }

  async delete(key: string): Promise<void> {
    // Keys from older records (Drive, Dropbox, disk paths) never exist here.
    if (!KEY_PATTERN.test(key)) return;
    const db = await this.dbProvider();
    const id = new ObjectId(key);
    // Chunks first: a failure in between leaves the fs.files entry for a retry.
    await db.collection("fs.chunks").deleteMany({ files_id: id });
    await db.collection("fs.files").deleteOne({ _id: id });
  }
}
