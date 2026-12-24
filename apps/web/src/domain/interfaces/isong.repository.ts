import type { Song, SongStatus } from "../entities/choir";
import type { SwrStream } from "../entities/swr-result";

export interface SongListOptions {
  /** Conductor view: include the songs in the trash. */
  includeTrash?: boolean;
  /** Conductor view: only the songs in the trash. */
  trashOnly?: boolean;
  /** Forces the chorister view, even for a conductor session. */
  audience?: "chorister";
  /** Chorister view: only the active songs. */
  onlyActive?: boolean;
}

export interface SongSaveInput {
  id?: string;
  choirId?: string;
  presentationId?: string;
  title: string;
  note?: string | null;
  published?: boolean;
  status?: SongStatus;
  activeFrom?: string | null;
  activeUntil?: string | null;
}

export interface ISongRepository {
  list(options?: SongListOptions): SwrStream<Song[]>;
  save(input: SongSaveInput): Promise<Song>;
}
