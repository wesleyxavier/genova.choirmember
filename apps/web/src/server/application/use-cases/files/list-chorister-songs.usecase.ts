import type { Presentation, Song } from "@/shared/domain/entities/choir";
import {
  isSongActiveForChoristers,
  isSongReadableByChoristers,
} from "../../../domain/services/chorister-access.service";

export class ListChoristerSongsUseCase {
  constructor(
    private readonly listSongs: (choirId: string) => Promise<Song[]>,
    private readonly listPresentations: (choirId: string) => Promise<Presentation[]>
  ) {}

  /** Active songs (and optionally `disponivel` songs) with their active files only. */
  async execute(
    choirId: string,
    options: { includeAvailable?: boolean } = {}
  ): Promise<Song[]> {
    const [songs, presentations] = await Promise.all([
      this.listSongs(choirId),
      this.listPresentations(choirId),
    ]);
    const predicate = options.includeAvailable
      ? isSongReadableByChoristers
      : isSongActiveForChoristers;
    return songs
      .filter((song) => predicate(song, presentations))
      .map((song) => ({ ...song, files: (song.files ?? []).filter((f) => f.active) }));
  }
}
