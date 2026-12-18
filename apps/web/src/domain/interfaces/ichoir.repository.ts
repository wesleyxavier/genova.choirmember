import type { Choir } from "../entities/choir";

export interface IChoirRepository {
  findBySlug(slug: string): Promise<Choir | null>;
  save(choir: Choir): Promise<void>;
  updateConductorNote(choirId: string, note: string | null): Promise<void>;
}
