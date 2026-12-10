export interface IArquivoStorage {
  save(key: string, blob: Blob): Promise<void>;
  read(key: string): Promise<Blob | null>;
  delete(key: string): Promise<void>;
}
