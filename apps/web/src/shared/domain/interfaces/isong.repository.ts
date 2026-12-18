import type { Song } from "../entities/choir";

export interface ISongRepository {
  listByChoir(choirId: string, onlyPublished?: boolean): Promise<Song[]>;
  listByPresentation(presentationId: string, onlyPublished?: boolean): Promise<Song[]>;
  findById(id: string): Promise<Song | null>;
  save(song: Song): Promise<void>;
  deletePermanently(id: string): Promise<void>;
}
