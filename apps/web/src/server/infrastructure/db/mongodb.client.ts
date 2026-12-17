import { MongoClient, type Collection, type Db, type Document } from "mongodb";

export const MONGO_COLLECTIONS = [
  "choirs",
  "songs",
  "presentations",
  "notices",
  "importJobs",
  "driveConnections",
  "rateLimits",
] as const;

export type MongoCollectionName = (typeof MONGO_COLLECTIONS)[number];

interface GlobalMongoState {
  __choirmemberMongoClientPromise?: Promise<MongoClient>;
  __choirmemberMongoUri?: string;
  __choirmemberMongoIndexesPromise?: Promise<void>;
}

const globalForMongo = globalThis as typeof globalThis & GlobalMongoState;

export async function ensureMongoIndexes(db: Db): Promise<void> {
  if (globalForMongo.__choirmemberMongoIndexesPromise) {
    return globalForMongo.__choirmemberMongoIndexesPromise;
  }

  const indexTask = (async () => {
    await Promise.all(
      MONGO_COLLECTIONS.map((name) =>
        db.collection(name).createIndex({ choirId: 1 })
      )
    );

    const songs = db.collection("songs");
    await Promise.all([
      songs.createIndex({ choirId: 1, titleNorm: 1 }),
      songs.createIndex({ choirId: 1, status: 1 }),
      // IMPORTANT: NO TTL index on songs.deleteAt; trash is purged manually/opportunistically.
      songs.createIndex({ deleteAt: 1 }),
    ]);

    const rateLimits = db.collection("rateLimits");
    await rateLimits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  })();

  globalForMongo.__choirmemberMongoIndexesPromise = indexTask.catch((err) => {
    globalForMongo.__choirmemberMongoIndexesPromise = undefined;
    throw err;
  });

  return globalForMongo.__choirmemberMongoIndexesPromise;
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not configured");
  }

  if (
    !globalForMongo.__choirmemberMongoClientPromise ||
    globalForMongo.__choirmemberMongoUri !== uri
  ) {
    const client = new MongoClient(uri);
    globalForMongo.__choirmemberMongoUri = uri;
    globalForMongo.__choirmemberMongoIndexesPromise = undefined;
    globalForMongo.__choirmemberMongoClientPromise = client.connect().catch((err) => {
      globalForMongo.__choirmemberMongoClientPromise = undefined;
      throw err;
    });
  }

  return globalForMongo.__choirmemberMongoClientPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB_NAME?.trim() || undefined;
  const db = client.db(dbName);
  await ensureMongoIndexes(db);
  return db;
}

export async function getMongoCollection<T extends Document = Document>(
  name: MongoCollectionName
): Promise<Collection<T>> {
  const db = await getMongoDb();
  return db.collection<T>(name);
}

export function resetMongoClientCacheForTests(): void {
  globalForMongo.__choirmemberMongoClientPromise = undefined;
  globalForMongo.__choirmemberMongoUri = undefined;
  globalForMongo.__choirmemberMongoIndexesPromise = undefined;
}
