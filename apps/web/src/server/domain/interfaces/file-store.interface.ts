export interface StoredFile {
  content: Uint8Array;
  fileName: string;
  mimeType: string;
}

export interface OpenedFile {
  fileName: string;
  mimeType: string;
  size: number;
  /** Streams the whole content, or the inclusive byte interval when given. */
  stream(range?: { start: number; end: number }): ReadableStream<Uint8Array>;
}

/**
 * Binary storage addressed by an opaque key. Implementations may use GridFS,
 * an object bucket, a SQLite BLOB or a PostgreSQL bytea column.
 */
export interface IFileStore {
  put(input: {
    content: Uint8Array;
    fileName: string;
    mimeType: string;
  }): Promise<{ key: string; size: number }>;
  get(key: string): Promise<StoredFile | null>;
  open(key: string): Promise<OpenedFile | null>;
  /** Idempotent: deleting a key that does not exist resolves. */
  delete(key: string): Promise<void>;
}
