import type { SavePresentationDto } from "@/domain/dtos/manage.dto";
import type { Presentation } from "@/domain/entities/choir";
import { ValidationError } from "@/domain/errors/domain.error";
import type { IPresentationRepository } from "@/domain/interfaces/ipresentation.repository";

export class SavePresentationUseCase {
  constructor(private readonly presentationRepo: IPresentationRepository) {}

  async execute(dto: SavePresentationDto): Promise<Presentation> {
    const name = dto.name.trim();
    if (!name) {
      throw new ValidationError("Presentation name is required.");
    }
    const presentation: Presentation = {
      id: dto.id ?? crypto.randomUUID(),
      choirId: dto.choirId,
      name,
      status: dto.status,
      order: dto.order ?? 0,
      driveUrl: dto.driveUrl?.trim() || null,
    };
    await this.presentationRepo.save(presentation);
    return presentation;
  }
}
