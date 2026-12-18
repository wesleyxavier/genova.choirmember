import type { Presentation } from "@/shared/domain/entities/choir";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import { IndexedDbPresentationRepository } from "./indexeddb-presentation.repository";

export class HttpPresentationRepository implements IPresentationRepository {
  constructor(
    private readonly cache: IPresentationRepository = new IndexedDbPresentationRepository(),
    private readonly fetchFn: typeof fetch = globalThis.fetch
  ) {}

  async listByChoir(choirId: string): Promise<Presentation[]> {
    try {
      const response = await this.fetchFn(
        `/api/presentations?choirId=${encodeURIComponent(choirId)}`,
        { method: "GET" }
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} listing presentations`);
      }
      const presentations = (await response.json()) as Presentation[];
      await Promise.all(
        presentations.map((p) => this.cache.save(p).catch(() => undefined))
      );
      return presentations;
    } catch {
      return this.cache.listByChoir(choirId);
    }
  }

  async findById(id: string): Promise<Presentation | null> {
    try {
      const response = await this.fetchFn(
        `/api/presentations?id=${encodeURIComponent(id)}`,
        { method: "GET" }
      );
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching presentation`);
      }
      const presentation = (await response.json()) as Presentation | null;
      if (presentation) {
        await this.cache.save(presentation).catch(() => undefined);
      }
      return presentation;
    } catch {
      return this.cache.findById(id);
    }
  }

  async save(presentation: Presentation): Promise<void> {
    const response = await this.fetchFn("/api/presentations", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(presentation),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} saving presentation`);
    }
    await this.cache.save(presentation).catch(() => undefined);
  }

  async delete(id: string): Promise<void> {
    const response = await this.fetchFn(
      `/api/presentations?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} deleting presentation`);
    }
    await this.cache.delete(id).catch(() => undefined);
  }
}
