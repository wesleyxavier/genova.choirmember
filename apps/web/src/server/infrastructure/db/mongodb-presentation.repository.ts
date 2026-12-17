import { randomUUID } from "node:crypto";
import type { Collection, Filter } from "mongodb";
import type { Presentation, Song } from "@/domain/entities/choir";
import type { IPresentationRepository } from "@/domain/interfaces/ipresentation.repository";
import { getMongoCollection } from "./mongodb.client";
import { RepositoryValidationError } from "./repository.errors";

function toPresentation(doc: Presentation & { _id?: unknown }): Presentation {
  const { _id: _omitId, ...rest } = doc;
  return rest;
}

export class MongoPresentationRepository implements IPresentationRepository {
  constructor(
    private readonly presentationCollectionProvider: () => Promise<Collection<Presentation>> = () =>
      getMongoCollection<Presentation>("presentations"),
    private readonly songCollectionProvider: () => Promise<Collection<Song>> = () =>
      getMongoCollection<Song>("songs")
  ) {}

  async listByChoir(choirId: string): Promise<Presentation[]> {
    return this.listByChoirWithOptions(choirId, { onlyPublished: false });
  }

  async listByChoirWithOptions(
    choirId: string,
    options: { onlyPublished?: boolean } = {}
  ): Promise<Presentation[]> {
    const col = await this.presentationCollectionProvider();
    const filter: Filter<Presentation> = { choirId };

    if (options.onlyPublished) {
      filter.published = { $ne: false };
    }

    const docs = await col.find(filter).sort({ order: 1 }).toArray();
    const presentations = docs.map(toPresentation);

    if (!options.onlyPublished) {
      return presentations;
    }

    // For choristers: filter out songs that are in trash (deleteAt != null) or draft (status: 'rascunho')
    const songsCol = await this.songCollectionProvider();
    const activeSongs = await songsCol
      .find({
        choirId,
        status: { $ne: "rascunho" },
        published: { $ne: false },
        $or: [{ deleteAt: null }, { deleteAt: { $exists: false } }],
      })
      .toArray();
    const activeSongIds = new Set(activeSongs.map((s) => s.id));

    return presentations.map((pres) => ({
      ...pres,
      songs: pres.songs
        ? pres.songs.filter((ref) => activeSongIds.has(ref.songId))
        : undefined,
    }));
  }

  async findById(id: string): Promise<Presentation | null> {
    const col = await this.presentationCollectionProvider();
    const doc = await col.findOne({ id });
    return doc ? toPresentation(doc) : null;
  }

  async create(
    input: Omit<Presentation, "id"> & { id?: string }
  ): Promise<Presentation> {
    const presentation: Presentation = {
      ...input,
      id: input.id ?? randomUUID(),
    };
    await this.save(presentation);
    return presentation;
  }

  async save(presentation: Presentation): Promise<void> {
    if (!presentation.name?.trim()) {
      throw new RepositoryValidationError("Presentation name is required");
    }

    const col = await this.presentationCollectionProvider();
    await col.updateOne(
      { id: presentation.id },
      {
        $set: {
          ...presentation,
          name: presentation.name.trim(),
        },
      },
      { upsert: true }
    );
  }

  async delete(id: string): Promise<void> {
    const col = await this.presentationCollectionProvider();
    await col.deleteOne({ id });
  }
}
