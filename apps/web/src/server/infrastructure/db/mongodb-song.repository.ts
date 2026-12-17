import { randomUUID } from "node:crypto";
import type { Collection, Filter } from "mongodb";
import type { Song } from "@/domain/entities/choir";
import type { ISongRepository } from "@/domain/interfaces/isong.repository";
import { getMongoCollection } from "./mongodb.client";
import { RepositoryConflictError, RepositoryValidationError } from "./repository.errors";

export const TRASH_RETENTION_DAYS = 30;
const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function normalizeSongTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function toSong(doc: Song & { _id?: unknown }): Song {
  const { _id: _omitId, ...rest } = doc;
  return rest;
}

export class MongoSongRepository implements ISongRepository {
  constructor(
    private readonly collectionProvider: () => Promise<Collection<Song>> = () =>
      getMongoCollection<Song>("songs")
  ) {}

  async listByChoir(choirId: string, onlyPublished?: boolean): Promise<Song[]> {
    return this.listByChoirWithOptions(choirId, {
      onlyActive: onlyPublished,
      includeTrash: false,
    });
  }

  async listByChoirWithOptions(
    choirId: string,
    options: { onlyActive?: boolean; includeTrash?: boolean; trashOnly?: boolean } = {}
  ): Promise<Song[]> {
    const col = await this.collectionProvider();
    const filter: Filter<Song> = { choirId };

    if (options.trashOnly) {
      filter.deleteAt = { $ne: null } as Filter<Song>["deleteAt"];
    } else if (!options.includeTrash) {
      filter.$or = [{ deleteAt: null }, { deleteAt: { $exists: false } }];
    }

    if (options.onlyActive) {
      filter.status = { $ne: "rascunho" };
      filter.published = { $ne: false };
      filter.$or = [{ deleteAt: null }, { deleteAt: { $exists: false } }];
    }

    const docs = await col.find(filter).sort({ createdAt: -1 }).toArray();
    return docs.map(toSong);
  }

  async listByPresentation(
    presentationId: string,
    onlyPublished?: boolean
  ): Promise<Song[]> {
    const col = await this.collectionProvider();
    const filter: Filter<Song> = {
      presentationId,
      $or: [{ deleteAt: null }, { deleteAt: { $exists: false } }],
    };

    if (onlyPublished) {
      filter.status = { $ne: "rascunho" };
      filter.published = { $ne: false };
    }

    const docs = await col.find(filter).sort({ createdAt: 1 }).toArray();
    return docs.map(toSong);
  }

  async listExpiredTrash(choirId?: string, now: Date = new Date()): Promise<Song[]> {
    const col = await this.collectionProvider();
    const filter: Filter<Song> = {
      deleteAt: { $ne: null, $lte: now.toISOString() },
    };
    if (choirId) {
      filter.choirId = choirId;
    }

    const docs = await col.find(filter).toArray();
    return docs.map(toSong);
  }

  async findById(id: string): Promise<Song | null> {
    const col = await this.collectionProvider();
    const doc = await col.findOne({ id });
    return doc ? toSong(doc) : null;
  }

  async findByIds(ids: string[]): Promise<Song[]> {
    if (ids.length === 0) return [];
    const col = await this.collectionProvider();
    const docs = await col.find({ id: { $in: ids } }).toArray();
    return docs.map(toSong);
  }

  async create(
    input: Omit<Song, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<Song> {
    const now = new Date().toISOString();
    const song: Song = {
      ...input,
      id: input.id ?? randomUUID(),
      titleNorm: normalizeSongTitle(input.title),
      status: input.status ?? "ativa",
      deleteAt: input.deleteAt ?? null,
      createdAt: now,
      updatedAt: now,
    };

    await this.save(song);
    return song;
  }

  async save(song: Song): Promise<void> {
    const trimmedTitle = song.title.trim();
    if (!trimmedTitle) {
      throw new RepositoryValidationError("Song title is required");
    }

    const titleNorm = normalizeSongTitle(trimmedTitle);
    const col = await this.collectionProvider();

    const duplicate = await col.findOne({
      choirId: song.choirId,
      titleNorm,
      id: { $ne: song.id },
      $or: [{ deleteAt: null }, { deleteAt: { $exists: false } }],
    });

    if (duplicate) {
      throw new RepositoryConflictError(
        `A song with title "${trimmedTitle}" already exists in the library.`
      );
    }

    const nextSong: Song = {
      ...song,
      title: trimmedTitle,
      titleNorm,
      updatedAt: new Date().toISOString(),
    };

    await col.updateOne(
      { id: nextSong.id },
      { $set: nextSong },
      { upsert: true }
    );
  }

  async softDelete(id: string, now: Date = new Date()): Promise<Song | null> {
    const col = await this.collectionProvider();
    const existing = await this.findById(id);
    if (!existing) {
      return null;
    }

    const deleteAt = new Date(now.getTime() + TRASH_RETENTION_MS).toISOString();
    const updatedAt = now.toISOString();

    await col.updateOne(
      { id },
      { $set: { deleteAt, updatedAt } }
    );

    return {
      ...existing,
      deleteAt,
      updatedAt,
    };
  }

  async restore(id: string): Promise<Song | null> {
    const col = await this.collectionProvider();
    const existing = await this.findById(id);
    if (!existing) {
      return null;
    }

    const updatedAt = new Date().toISOString();
    await col.updateOne(
      { id },
      {
        $unset: { deleteAt: "" },
        $set: { updatedAt },
      }
    );

    return {
      ...existing,
      deleteAt: null,
      updatedAt,
    };
  }

  async deletePermanently(id: string): Promise<void> {
    const col = await this.collectionProvider();
    await col.deleteOne({ id });
  }

  async deleteManyPermanently(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const col = await this.collectionProvider();
    const result = await col.deleteMany({ id: { $in: ids } });
    return result.deletedCount;
  }
}
