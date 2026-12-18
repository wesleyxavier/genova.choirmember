/** Keeps the content of the files of an import job until each one is uploaded. */
export interface IImportStaging {
  put(jobId: string, files: Map<string, Blob>): Promise<void>;
  get(jobId: string, trackId: string): Promise<Blob | null>;
  delete(jobId: string, trackId: string): Promise<void>;
}
