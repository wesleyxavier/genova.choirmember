import { randomUUID } from "node:crypto";
import type { Collection, Filter } from "mongodb";
import { MAX_NOTE_LENGTH } from "@/shared/domain/constants/choir.constants";
import type { Notice } from "@/shared/domain/entities/choir";
import { getMongoCollection } from "./mongodb.client";
import { RepositoryValidationError } from "./repository.errors";

function toNotice(doc: Notice & { _id?: unknown }): Notice {
  const { _id: _omitId, ...rest } = doc;
  return rest;
}

export class MongoNoticeRepository {
  constructor(
    private readonly collectionProvider: () => Promise<Collection<Notice>> = () =>
      getMongoCollection<Notice>("notices")
  ) {}

  async listByChoir(
    choirId: string,
    options: { onlyActive?: boolean } = {}
  ): Promise<Notice[]> {
    const col = await this.collectionProvider();
    const filter: Filter<Notice> = { choirId };
    if (options.onlyActive) {
      filter.active = true;
    }
    const docs = await col.find(filter).sort({ createdAt: -1 }).toArray();
    return docs.map(toNotice);
  }

  async findById(id: string): Promise<Notice | null> {
    const col = await this.collectionProvider();
    const doc = await col.findOne({ id });
    return doc ? toNotice(doc) : null;
  }

  async create(
    choirId: string,
    text: string,
    active: boolean = true
  ): Promise<Notice> {
    const now = new Date().toISOString();
    const notice: Notice = {
      id: randomUUID(),
      choirId,
      text,
      active,
      createdAt: now,
      updatedAt: now,
    };
    await this.save(notice);
    return notice;
  }

  async save(notice: Notice): Promise<void> {
    const trimmed = notice.text?.trim() ?? "";
    if (!trimmed) {
      throw new RepositoryValidationError("Notice text is required");
    }
    if (trimmed.length > MAX_NOTE_LENGTH) {
      throw new RepositoryValidationError(
        `Notice text must be at most ${MAX_NOTE_LENGTH} characters`
      );
    }

    const col = await this.collectionProvider();
    const updatedAt = new Date().toISOString();
    await col.updateOne(
      { id: notice.id },
      {
        $set: {
          ...notice,
          text: trimmed,
          updatedAt,
        },
      },
      { upsert: true }
    );
  }

  async delete(id: string): Promise<void> {
    const col = await this.collectionProvider();
    await col.deleteOne({ id });
  }
}
