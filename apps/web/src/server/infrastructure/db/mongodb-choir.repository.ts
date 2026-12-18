import type { Collection } from "mongodb";
import type { Choir, ChoirVoice } from "@/shared/domain/entities/choir";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import { getMongoCollection } from "./mongodb.client";
import { RepositoryConflictError } from "./repository.errors";

export const DEFAULT_CHOIR_ID = "default";

export const DEFAULT_CHOIR_VOICES: ChoirVoice[] = [
  {
    id: "soprano",
    name: "Soprano",
    abbr: "S",
    aliases: ["soprano", "s"],
    order: 1,
    active: true,
  },
  {
    id: "contralto",
    name: "Contralto",
    abbr: "C",
    aliases: ["contralto", "alto", "c"],
    order: 2,
    active: true,
  },
  {
    id: "tenor",
    name: "Tenor",
    abbr: "T",
    aliases: ["tenor", "t"],
    order: 3,
    active: true,
  },
  {
    id: "baixo",
    name: "Baixo",
    abbr: "B",
    aliases: ["baixo", "bass", "b"],
    order: 4,
    active: true,
  },
];

export type ChoirDocument = Choir & { choirId: string };

interface SongAssetRefDoc {
  choirId: string;
  files?: Array<{ voiceId?: string }>;
  assets?: Array<{ voiceId?: string }>;
}

function toChoir(doc: ChoirDocument & { _id?: unknown }): Choir {
  const { _id: _omitId, choirId: _omitChoirId, ...rest } = doc;
  return {
    ...rest,
    voices:
      rest.voices && rest.voices.length > 0
        ? rest.voices
        : DEFAULT_CHOIR_VOICES.map((v) => ({ ...v, aliases: [...v.aliases] })),
  };
}

export class MongoChoirRepository implements IChoirRepository {
  constructor(
    private readonly choirCollectionProvider: () => Promise<Collection<ChoirDocument>> = () =>
      getMongoCollection<ChoirDocument>("choirs"),
    private readonly songCollectionProvider: () => Promise<Collection<SongAssetRefDoc>> = () =>
      getMongoCollection<SongAssetRefDoc>("songs")
  ) {}

  async findById(id: string): Promise<Choir | null> {
    const col = await this.choirCollectionProvider();
    const doc = await col.findOne({ $or: [{ id }, { choirId: id }] });
    return doc ? toChoir(doc) : null;
  }

  async findBySlug(slug: string): Promise<Choir | null> {
    const col = await this.choirCollectionProvider();
    const doc = await col.findOne({ slug });
    return doc ? toChoir(doc) : null;
  }

  async getOrCreateDefault(choirId: string = DEFAULT_CHOIR_ID): Promise<Choir> {
    const existing = await this.findById(choirId);
    if (existing) {
      return existing;
    }

    const defaultChoir: Choir = {
      id: choirId,
      slug: choirId,
      name: "Coral",
      church: "",
      conductorNote: null,
      regenteName: "",
      voices: DEFAULT_CHOIR_VOICES.map((v) => ({ ...v, aliases: [...v.aliases] })),
    };

    await this.save(defaultChoir);
    return defaultChoir;
  }

  private async ensureNoRemovedVoicesHaveSongs(
    choirId: string,
    existingVoices: ChoirVoice[] | undefined,
    nextVoices: ChoirVoice[] | undefined
  ): Promise<void> {
    if (!existingVoices || !nextVoices) return;

    const nextIds = new Set(nextVoices.map((v) => v.id));
    const removedIds = existingVoices
      .map((v) => v.id)
      .filter((id) => !nextIds.has(id));

    if (removedIds.length === 0) return;

    const songsCol = await this.songCollectionProvider();
    const referencingSong = await songsCol.findOne({
      choirId,
      $or: [
        { "files.voiceId": { $in: removedIds } },
        { "assets.voiceId": { $in: removedIds } },
      ],
    });

    if (referencingSong) {
      throw new RepositoryConflictError(
        "Cannot delete a voice that has linked files in songs. Deactivate it instead (active: false)."
      );
    }
  }

  async save(choir: Choir): Promise<void> {
    const col = await this.choirCollectionProvider();
    const existing = await col.findOne({ id: choir.id });

    const voicesToSave =
      choir.voices && choir.voices.length > 0
        ? choir.voices
        : existing?.voices && existing.voices.length > 0
          ? existing.voices
          : DEFAULT_CHOIR_VOICES.map((v) => ({ ...v, aliases: [...v.aliases] }));

    await this.ensureNoRemovedVoicesHaveSongs(
      choir.id,
      existing?.voices,
      voicesToSave
    );

    await col.updateOne(
      { id: choir.id },
      {
        $set: {
          ...choir,
          choirId: choir.id,
          voices: voicesToSave,
        },
      },
      { upsert: true }
    );
  }

  async updateProfile(
    choirId: string,
    patch: {
      name?: string;
      church?: string;
      regenteName?: string;
      conductorNote?: string | null;
      voices?: ChoirVoice[];
    }
  ): Promise<Choir> {
    const current = await this.getOrCreateDefault(choirId);
    const updated: Choir = {
      ...current,
      name: patch.name !== undefined ? patch.name : current.name,
      church: patch.church !== undefined ? patch.church : current.church,
      regenteName:
        patch.regenteName !== undefined ? patch.regenteName : current.regenteName,
      conductorNote:
        patch.conductorNote !== undefined
          ? patch.conductorNote
          : current.conductorNote,
      voices: patch.voices !== undefined ? patch.voices : current.voices,
    };

    await this.save(updated);
    return updated;
  }

  async updateConductorNote(choirId: string, note: string | null): Promise<void> {
    const col = await this.choirCollectionProvider();
    await col.updateOne(
      { id: choirId },
      { $set: { conductorNote: note } }
    );
  }
}
