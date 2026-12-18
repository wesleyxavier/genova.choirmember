import type { Song } from "@/shared/domain/entities/choir";
import type { SongFile } from "@/shared/domain/entities/song-file";

/**
 * - `slot`: the new file replaces the active files of the same type and label.
 * - `same-name`: the new file replaces only an active file of the same type,
 *   label and file name, and is added next to the others.
 */
export type SongFileReplaceMode = "slot" | "same-name";

export type NewSongFile = Omit<SongFile, "version">;

export interface AttachFileResult {
  song: Song;
  /** False when a file with the same id was already attached to the song. */
  attached: boolean;
}

export interface ISongFileRepository {
  /**
   * Atomically appends the file to the song and deactivates the files it
   * replaces. Resolves null when the song does not exist or is in the trash.
   */
  attachFile(
    songId: string,
    file: NewSongFile,
    mode: SongFileReplaceMode
  ): Promise<AttachFileResult | null>;
  findById(id: string): Promise<Song | null>;
  deletePermanently(id: string): Promise<void>;
}
