import { apiFetch } from "../http/api-fetch";
import type { Song } from "@/domain/entities/choir";
import type { ISongRepository } from "@/domain/interfaces/isong.repository";
import { IndexedDbSongRepository } from "./indexeddb-song.repository";

export class HttpSongRepository implements ISongRepository {
  constructor(
    private readonly cache: ISongRepository = new IndexedDbSongRepository(),
    private readonly fetchFn: typeof fetch = apiFetch
  ) {}

  async listByChoir(choirId: string, onlyPublished = false): Promise<Song[]> {
    try {
      const params = new URLSearchParams({
        choirId,
        onlyPublished: String(onlyPublished),
      });
      const response = await this.fetchFn(`/api/songs?${params.toString()}`, {
        method: "GET",
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} listing songs by choir`);
      }
      const songs = (await response.json()) as Song[];
      await Promise.all(
        songs.map((song) => this.cache.save(song).catch(() => undefined))
      );
      return songs;
    } catch {
      return this.cache.listByChoir(choirId, onlyPublished);
    }
  }

  async listByPresentation(
    presentationId: string,
    onlyPublished = false
  ): Promise<Song[]> {
    try {
      const params = new URLSearchParams({
        presentationId,
        onlyPublished: String(onlyPublished),
      });
      const response = await this.fetchFn(`/api/songs?${params.toString()}`, {
        method: "GET",
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} listing songs by presentation`);
      }
      const songs = (await response.json()) as Song[];
      await Promise.all(
        songs.map((song) => this.cache.save(song).catch(() => undefined))
      );
      return songs;
    } catch {
      return this.cache.listByPresentation(presentationId, onlyPublished);
    }
  }

  async findById(id: string): Promise<Song | null> {
    try {
      const response = await this.fetchFn(
        `/api/songs?id=${encodeURIComponent(id)}`,
        { method: "GET" }
      );
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching song`);
      }
      const song = (await response.json()) as Song | null;
      if (song) {
        await this.cache.save(song).catch(() => undefined);
      }
      return song;
    } catch {
      return this.cache.findById(id);
    }
  }

  async save(song: Song): Promise<void> {
    const response = await this.fetchFn("/api/songs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(song),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} saving song`);
    }
    await this.cache.save(song).catch(() => undefined);
  }

  async deletePermanently(id: string): Promise<void> {
    const response = await this.fetchFn(
      `/api/songs?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} deleting song`);
    }
    await this.cache.deletePermanently(id).catch(() => undefined);
  }
}
