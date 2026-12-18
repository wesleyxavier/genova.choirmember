import type { Collection } from "mongodb";
import type { RateLimitEntry, RateLimitStore } from "@/server/auth/regente";
import { getMongoCollection } from "./mongodb.client";

const DEFAULT_ATTEMPT_TTL_MS = 60 * 1000;

export interface RateLimitDocument {
  _id: string;
  choirId: string;
  attempts: number;
  blockedUntil: number | null;
  updatedAt: number;
  expiresAt: Date;
}

export class MongoRateLimitStore implements RateLimitStore {
  constructor(
    private readonly collectionProvider: () => Promise<Collection<RateLimitDocument>> = () =>
      getMongoCollection<RateLimitDocument>("rateLimits")
  ) {}

  async get(ip: string): Promise<RateLimitEntry | null> {
    const col = await this.collectionProvider();
    const doc = await col.findOne({ _id: ip });
    if (!doc) {
      return null;
    }

    return {
      attempts: doc.attempts,
      blockedUntil: doc.blockedUntil,
      updatedAt: doc.updatedAt,
    };
  }

  async set(ip: string, entry: RateLimitEntry): Promise<void> {
    const col = await this.collectionProvider();
    const expiresAtMs =
      entry.blockedUntil !== null
        ? entry.blockedUntil
        : entry.updatedAt + DEFAULT_ATTEMPT_TTL_MS;

    await col.updateOne(
      { _id: ip },
      {
        $set: {
          choirId: "global",
          attempts: entry.attempts,
          blockedUntil: entry.blockedUntil,
          updatedAt: entry.updatedAt,
          expiresAt: new Date(expiresAtMs),
        },
      },
      { upsert: true }
    );
  }

  async delete(ip: string): Promise<void> {
    const col = await this.collectionProvider();
    await col.deleteOne({ _id: ip });
  }
}
