import type { Choir, Presentation, Song } from "@/domain/entities/choir";
import type { SwrStream } from "@/domain/entities/swr-result";
import type { IChoirRepository } from "@/domain/interfaces/ichoir.repository";
import type { IPresentationRepository } from "@/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/domain/interfaces/isong.repository";
import { listPendingAttention, type PendingSong } from "@/domain/services/song.service";
import { combineSwr, mapSwr } from "@/application/swr/combine-swr";

export interface HomeDataDto {
  choir: Choir;
  presentations: Presentation[];
  currentPresentation: Presentation | null;
  publishedSongs: Song[];
  allSongs: Song[];
  pendingSongs: PendingSong[];
}

export class LoadHomeUseCase {
  constructor(
    private readonly choirRepo: IChoirRepository,
    private readonly presentationRepo: IPresentationRepository,
    private readonly songRepo: ISongRepository
  ) {}

  /** Cache first, then the network. The choir comes from the session. */
  execute(): SwrStream<HomeDataDto> {
    const combined = combineSwr({
      choir: this.choirRepo.get(),
      presentations: this.presentationRepo.list(),
      songs: this.songRepo.list(),
    });
    return mapSwr(combined, ({ choir, presentations, songs }) => ({
      choir,
      presentations,
      currentPresentation: presentations.find((p) => p.status === "current") ?? presentations[0] ?? null,
      publishedSongs: songs.filter((s) => s.published),
      allSongs: songs,
      pendingSongs: listPendingAttention(songs),
    }));
  }
}
