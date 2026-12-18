import { randomUUID } from "node:crypto";
import type { Collection, Filter } from "mongodb";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import {
  isPresentationActive,
  isSongReadableByChoristers,
} from "@/server/domain/services/chorister-access.service";
import { getMongoCollection } from "./mongodb.client";
import { RepositoryValidationError } from "./repository.errors";

function toPresentation(doc: Presentation & { _id?: unknown }): Presentation {
  const { _id: _omitId, ...rest } = doc;
  const rawDates = Array.isArray(rest.dates) && rest.dates.length > 0
    ? [...new Set(rest.dates)].sort()
    : rest.date
      ? [rest.date]
      : [];
  return {
    ...rest,
    dates: rawDates,
    date: rest.date ?? rawDates[0] ?? null,
  };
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
      filter.status = { $ne: "preparacao" };
    }

    const docs = await col.find(filter).sort({ order: 1 }).toArray();
    const mapped = docs.map(toPresentation);

    if (!options.onlyPublished) {
      return mapped;
    }

    const presentations = mapped.filter((pres) => isPresentationActive(pres));

    // For choristers: keep only songs that are readable (not draft/archived/trashed).
    const songsCol = await this.songCollectionProvider();
    const allSongs = await songsCol.find({ choirId }).toArray();
    const visibleSongIds = new Set(
      allSongs
        .filter((s) => isSongReadableByChoristers(s, presentations))
        .map((s) => s.id)
    );

    return presentations.map((pres) => ({
      ...pres,
      songs: pres.songs
        ? pres.songs.filter((ref) => visibleSongIds.has(ref.songId))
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
