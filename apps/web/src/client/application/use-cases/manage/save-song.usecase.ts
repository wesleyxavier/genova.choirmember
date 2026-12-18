import { MAX_NOTE_LENGTH } from "@/shared/domain/constants/choir.constants";
import type { SaveSongDto } from "@/shared/domain/dtos/manage.dto";
import type { Song } from "@/shared/domain/entities/choir";
import { ValidationError } from "@/shared/domain/errors/domain.error";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";

export class SaveSongUseCase {
  constructor(private readonly songRepo: ISongRepository) {}

  async execute(dto: SaveSongDto): Promise<Song> {
    const title = dto.title.trim();
    if (!title) {
      throw new ValidationError("Song title is required.");
    }
    if (!dto.presentationId) {
      throw new ValidationError("Presentation is required.");
    }
    const note = dto.note?.trim() || null;
    if (note && note.length > MAX_NOTE_LENGTH) {
      throw new ValidationError(`Note must be at most ${MAX_NOTE_LENGTH} characters.`);
    }

    const existing = dto.id ? await this.songRepo.findById(dto.id) : null;
    const now = new Date().toISOString();
    const song: Song = {
      id: existing?.id ?? dto.id ?? crypto.randomUUID(),
      choirId: dto.choirId,
      presentationId: dto.presentationId,
      title,
      note,
      published: dto.published ?? existing?.published ?? true,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      files: existing?.files ?? [],
    };
    await this.songRepo.save(song);
    return song;
  }
}
