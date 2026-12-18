import { randomUUID } from "node:crypto";
import type { Collection } from "mongodb";
import type { ImportJob } from "@/shared/domain/entities/choir";
import { getMongoCollection } from "./mongodb.client";

function toImportJob(doc: ImportJob & { _id?: unknown }): ImportJob {
  const { _id: _omitId, ...rest } = doc;
  return rest;
}

export class MongoImportJobRepository {
  constructor(
    private readonly collectionProvider: () => Promise<Collection<ImportJob>> = () =>
      getMongoCollection<ImportJob>("importJobs")
  ) {}

  async listByChoir(choirId: string): Promise<ImportJob[]> {
    const col = await this.collectionProvider();
    const docs = await col.find({ choirId }).sort({ createdAt: -1 }).toArray();
    return docs.map(toImportJob);
  }

  async findById(id: string): Promise<ImportJob | null> {
    const col = await this.collectionProvider();
    const doc = await col.findOne({ id });
    return doc ? toImportJob(doc) : null;
  }

  async create(
    input: Omit<ImportJob, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<ImportJob> {
    const now = new Date().toISOString();
    const job: ImportJob = {
      ...input,
      id: input.id ?? randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    await this.save(job);
    return job;
  }

  async save(job: ImportJob): Promise<void> {
    const col = await this.collectionProvider();
    await col.updateOne(
      { id: job.id },
      { $set: { ...job, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
  }

  async updateProgress(
    id: string,
    patch: Partial<
      Pick<
        ImportJob,
        "status" | "totalFiles" | "processedFiles" | "createdSongs" | "errors"
      >
    >
  ): Promise<ImportJob | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated: ImportJob = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await this.save(updated);
    return updated;
  }
}
