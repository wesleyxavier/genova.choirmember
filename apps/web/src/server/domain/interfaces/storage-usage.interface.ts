/** Reports how much space the stored files take, whatever the storage backend. */
export interface IStorageUsage {
  totalBytes(): Promise<number>;
}
