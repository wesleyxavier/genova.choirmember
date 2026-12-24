import type { Choir, Presentation, Song } from "@/domain/entities/choir";
import type { SwrStream } from "@/domain/entities/swr-result";
import type { IChoirRepository } from "@/domain/interfaces/ichoir.repository";
import type { IPresentationRepository } from "@/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/domain/interfaces/isong.repository";
import { normalizeSearchText } from "@/domain/services/song.service";
import { combineSwr, mapSwr } from "@/application/swr/combine-swr";

export interface RepertoireDataDto {
  choir: Choir;
  presentations: Presentation[];
  songs: Song[];
}

export class ListRepertoireUseCase {
  constructor(
    private readonly choirRepo: IChoirRepository,
    private readonly presentationRepo: IPresentationRepository,
    private readonly songRepo: ISongRepository
  ) {}

  /** Cache first, then the network. `onlyPublished` hides the songs that are not published. */
  execute(onlyPublished = true): SwrStream<RepertoireDataDto> {
    const combined = combineSwr({
      choir: this.choirRepo.get(),
      presentations: this.presentationRepo.list(),
      songs: this.songRepo.list(),
    });
    return mapSwr(combined, ({ choir, presentations, songs }) => ({
      choir,
      presentations,
      songs: onlyPublished ? songs.filter((s) => s.published) : songs,
    }));
  }

  filterByTitle(songs: Song[], term: string): Song[] {
    const query = normalizeSearchText(term);
    if (!query) return songs;
    return songs.filter((s) => normalizeSearchText(s.title).includes(query));
  }
}
