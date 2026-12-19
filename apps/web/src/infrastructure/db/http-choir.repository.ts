import { apiFetch } from "../http/api-fetch";
import type { Choir } from "@/domain/entities/choir";
import type { IChoirRepository } from "@/domain/interfaces/ichoir.repository";
import { IndexedDbChoirRepository } from "./indexeddb-choir.repository";

export class HttpChoirRepository implements IChoirRepository {
  constructor(
    private readonly cache: IChoirRepository = new IndexedDbChoirRepository(),
    private readonly fetchFn: typeof fetch = apiFetch
  ) {}

  async findBySlug(slug: string): Promise<Choir | null> {
    try {
      const response = await this.fetchFn(
        `/api/choir?slug=${encodeURIComponent(slug)}`,
        { method: "GET" }
      );
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching choir`);
      }
      const choir = (await response.json()) as Choir | null;
      if (choir) {
        await this.cache.save(choir).catch(() => undefined);
      }
      return choir;
    } catch {
      return this.cache.findBySlug(slug);
    }
  }

  async save(choir: Choir): Promise<void> {
    const response = await this.fetchFn("/api/choir", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(choir),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} saving choir`);
    }
    await this.cache.save(choir).catch(() => undefined);
  }

  async updateConductorNote(choirId: string, note: string | null): Promise<void> {
    const response = await this.fetchFn("/api/choir", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ choirId, conductorNote: note }),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} updating conductor note`);
    }
    await this.cache.updateConductorNote(choirId, note).catch(() => undefined);
  }
}
