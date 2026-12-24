import type { Song } from "@/domain/entities/choir";
import { ValidationError } from "@/domain/errors/domain.error";
import type { IPresentationRepository } from "@/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/domain/interfaces/isong.repository";
import { readLatest } from "@/application/swr/combine-swr";

export interface LinkSongsToPresentationInput {
  songIds: string[];
  targetPresentationId: string;
}

export interface LinkSongsToPresentationResult {
  updatedSongs: Song[];
}

export class LinkSongsToPresentationUseCase {
  constructor(
    private readonly presentationRepo: IPresentationRepository,
    private readonly songRepo: ISongRepository
  ) {}

  async execute(input: LinkSongsToPresentationInput): Promise<LinkSongsToPresentationResult> {
    if (!input.targetPresentationId.trim()) {
      throw new ValidationError("Target presentation is required.");
    }
    if (input.songIds.length === 0) {
      throw new ValidationError("At least one song must be selected.");
    }

    // The latest answer is the network one, or the cache when the network fails.
    const [presentations, songs] = await Promise.all([
      readLatest(this.presentationRepo.list()),
      readLatest(this.songRepo.list()),
    ]);

    const presentation = presentations.find((p) => p.id === input.targetPresentationId);
    if (!presentation) {
      throw new ValidationError(`Presentation not found: ${input.targetPresentationId}`);
    }

    const updatedSongs: Song[] = [];
    for (const songId of input.songIds) {
      const song = songs.find((s) => s.id === songId);
      if (!song) {
        throw new ValidationError(`Song not found: ${songId}`);
      }
      if (song.choirId !== presentation.choirId) {
        throw new ValidationError(
          `Song "${song.title}" does not belong to the target presentation choir.`
        );
      }
      updatedSongs.push(
        await this.songRepo.save({
          id: song.id,
          choirId: song.choirId,
          presentationId: presentation.id,
          title: song.title,
        })
      );
    }

    return { updatedSongs };
  }
}
