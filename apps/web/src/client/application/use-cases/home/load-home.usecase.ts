import type { Choir, Presentation, Song } from "@/shared/domain/entities/choir";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import { listPendingAttention, type PendingSong } from "@/shared/domain/services/song.service";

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

  async execute(choirSlug: string): Promise<HomeDataDto> {
    const choir = await this.choirRepo.findBySlug(choirSlug);
    if (!choir) {
      throw new Error(`Choir not found: ${choirSlug}`);
    }
    const [presentations, allSongs] = await Promise.all([
      this.presentationRepo.listByChoir(choir.id),
      this.songRepo.listByChoir(choir.id, false),
    ]);
    const currentPresentation =
      presentations.find((p) => p.status === "current") ?? presentations[0] ?? null;
    const publishedSongs = allSongs.filter((s) => s.published);
    const pendingSongs = listPendingAttention(allSongs);

    return {
      choir,
      presentations,
      currentPresentation,
      publishedSongs,
      allSongs,
      pendingSongs,
    };
  }
}
