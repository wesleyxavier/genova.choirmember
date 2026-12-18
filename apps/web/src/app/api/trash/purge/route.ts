import { NextRequest, NextResponse } from "next/server";
import type { Song } from "@/shared/domain/entities/choir";
import { requireConductorSession } from "@/server/auth/regente";
import { purgeSongUseCase } from "@/server/di/files.container";
import { MongoSongRepository } from "@/server/infrastructure/db/mongodb-song.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const songRepository = new MongoSongRepository();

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

    const purgedIds: string[] = [];
    for (const song of targets) {
      await purgeSongUseCase.execute(song.id);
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
