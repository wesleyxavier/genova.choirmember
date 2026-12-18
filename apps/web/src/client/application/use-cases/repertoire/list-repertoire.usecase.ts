import type { Choir, Presentation, Song } from "@/shared/domain/entities/choir";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import { normalizeSearchText } from "@/shared/domain/services/song.service";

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

  async execute(choirSlug: string, onlyPublished = true): Promise<RepertoireDataDto> {
    const choir = await this.choirRepo.findBySlug(choirSlug);
    if (!choir) {
      throw new Error(`Choir not found: ${choirSlug}`);
    }
    const [presentations, songs] = await Promise.all([
      this.presentationRepo.listByChoir(choir.id),
      this.songRepo.listByChoir(choir.id, onlyPublished),
    ]);
    return { choir, presentations, songs };
  }

  filterByTitle(songs: Song[], term: string): Song[] {
    const query = normalizeSearchText(term);
    if (!query) return songs;
    return songs.filter((s) => normalizeSearchText(s.title).includes(query));
  }
}
