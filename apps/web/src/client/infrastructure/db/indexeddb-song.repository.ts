import type { Song } from "@/shared/domain/entities/choir";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import { idbDelete, idbGet, idbGetAll, idbPut, STORES } from "./indexeddb-client";

export class IndexedDbSongRepository implements ISongRepository {
  async listByChoir(choirId: string, onlyPublished = false): Promise<Song[]> {
    const all = await idbGetAll<Song>(STORES.MUSICAS);
    return all
      .filter((s) => s.choirId === choirId && (!onlyPublished || s.published))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async listByPresentation(presentationId: string, onlyPublished = false): Promise<Song[]> {
    const all = await idbGetAll<Song>(STORES.MUSICAS);
    return all
      .filter((s) => s.presentationId === presentationId && (!onlyPublished || s.published))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async findById(id: string): Promise<Song | null> {
    return (await idbGet<Song>(STORES.MUSICAS, id)) ?? null;
  }

  async save(song: Song): Promise<void> {
    await idbPut(STORES.MUSICAS, song);
  }

  async deletePermanently(id: string): Promise<void> {
    await idbDelete(STORES.MUSICAS, id);
  }
}
