import type { Song } from "@/shared/domain/entities/choir";
import { ValidationError } from "@/shared/domain/errors/domain.error";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";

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

  async execute(
    input: LinkSongsToPresentationInput
  ): Promise<LinkSongsToPresentationResult> {
    if (!input.targetPresentationId.trim()) {
      throw new ValidationError("Target presentation is required.");
    }
    if (input.songIds.length === 0) {
      throw new ValidationError("At least one song must be selected.");
    }

    const presentation = await this.presentationRepo.findById(
      input.targetPresentationId
    );
    if (!presentation) {
      throw new ValidationError(
        `Presentation not found: ${input.targetPresentationId}`
      );
    }

    const updatedSongs: Song[] = [];
    const now = new Date().toISOString();

    for (const songId of input.songIds) {
      const song = await this.songRepo.findById(songId);
      if (!song) {
        throw new ValidationError(`Song not found: ${songId}`);
      }
      if (song.choirId !== presentation.choirId) {
        throw new ValidationError(
          `Song "${song.title}" does not belong to the target presentation choir.`
        );
      }

      const updated: Song = {
        ...song,
        presentationId: presentation.id,
        updatedAt: now,
      };
      await this.songRepo.save(updated);
      updatedSongs.push(updated);
    }

    return { updatedSongs };
  }
}
