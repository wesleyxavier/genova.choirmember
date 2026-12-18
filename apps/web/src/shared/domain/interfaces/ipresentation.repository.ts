import type { Presentation } from "../entities/choir";

export interface IPresentationRepository {
  listByChoir(choirId: string): Promise<Presentation[]>;
  findById(id: string): Promise<Presentation | null>;
  save(presentation: Presentation): Promise<void>;
  delete(id: string): Promise<void>;
}
