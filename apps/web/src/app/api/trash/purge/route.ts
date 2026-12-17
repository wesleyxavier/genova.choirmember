import { NextRequest, NextResponse } from "next/server";
import type { Song } from "@/domain/entities/choir";
import { requireConductorSession } from "@/lib/auth/regente";
import { getActiveStorageGateway } from "@/server/di/storage.container";
import { MongoSongRepository } from "@/server/infrastructure/db/mongodb-song.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const songRepository = new MongoSongRepository();

function collectStorageKeys(song: Song): string[] {
  const keys = new Set<string>();
  for (const file of song.files ?? []) {
    if (file.storageKey) keys.add(file.storageKey);
    if (file.original?.storageKey) keys.add(file.original.storageKey);
    if (file.opus?.storageKey) keys.add(file.opus.storageKey);
  }
  return Array.from(keys);
}

export async function POST(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  let body: {
    ids?: string[];
    purgeExpired?: boolean;
    choirId?: string;
  } = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      body = JSON.parse(text) as typeof body;
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    const targetsMap = new Map<string, Song>();

    if (Array.isArray(body.ids) && body.ids.length > 0) {
      const byIds = await songRepository.findByIds(body.ids);
      for (const song of byIds) {
        if (song.deleteAt) {
          targetsMap.set(song.id, song);
        }
      }
    }

    if (body.purgeExpired) {
      const expired = await songRepository.listExpiredTrash(body.choirId);
      for (const song of expired) {
        targetsMap.set(song.id, song);
      }
    }

    const targets = Array.from(targetsMap.values());
    if (targets.length === 0) {
      return NextResponse.json(
        { purgedCount: 0, purgedIds: [] },
        { status: 200 }
      );
    }

    const storageGateway = getActiveStorageGateway();
    const purgedIds: string[] = [];

    // Delete storage files FIRST, then delete the MongoDB document
    for (const song of targets) {
      const keys = collectStorageKeys(song);
      if (storageGateway.delete) {
        for (const key of keys) {
          await storageGateway.delete(key);
        }
      }
      await songRepository.deletePermanently(song.id);
      purgedIds.push(song.id);
    }

    return NextResponse.json(
      { purgedCount: purgedIds.length, purgedIds },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
