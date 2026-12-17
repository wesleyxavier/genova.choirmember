import { NextRequest, NextResponse } from "next/server";
import type { Song, SongStatus } from "@/domain/entities/choir";
import type { SongFile } from "@/domain/entities/song-file";
import {
  isConductorAuthenticated,
  requireConductorSession,
} from "@/lib/auth/regente";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";
import { MongoSongRepository } from "@/server/infrastructure/db/mongodb-song.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const songRepository = new MongoSongRepository();

export async function GET(request: NextRequest) {
  try {
    const choirId =
      request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;
    const isConductor = await isConductorAuthenticated(request);

    if (!isConductor) {
      const songs = await songRepository.listByChoirWithOptions(choirId, {
        onlyActive: true,
      });
      return NextResponse.json({ songs }, { status: 200 });
    }

    const trashOnly = request.nextUrl.searchParams.get("trashOnly") === "true";
    const includeTrash =
      request.nextUrl.searchParams.get("includeTrash") === "true";

    const songs = await songRepository.listByChoirWithOptions(choirId, {
      onlyActive: false,
      includeTrash,
      trashOnly,
    });
    return NextResponse.json({ songs }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  let body: {
    id?: string;
    choirId?: string;
    presentationId?: string;
    title?: string;
    note?: string | null;
    published?: boolean;
    status?: SongStatus;
    files?: SongFile[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
    return NextResponse.json(
      { error: "Song title is required" },
      { status: 400 }
    );
  }

  try {
    const choirId = body.choirId?.trim() || DEFAULT_CHOIR_ID;

    if (body.id) {
      const existing = await songRepository.findById(body.id);
      if (existing) {
        const updated: Song = {
          ...existing,
          presentationId: body.presentationId ?? existing.presentationId,
          title: body.title,
          note: body.note !== undefined ? body.note : existing.note,
          published:
            body.published !== undefined ? body.published : existing.published,
          status: body.status ?? existing.status,
          files: body.files ?? existing.files,
        };
        await songRepository.save(updated);
        const saved = await songRepository.findById(updated.id);
        return NextResponse.json({ song: saved ?? updated }, { status: 200 });
      }
    }

    const created = await songRepository.create({
      id: body.id,
      choirId,
      presentationId: body.presentationId ?? "",
      title: body.title,
      note: body.note ?? null,
      published: body.published ?? true,
      status: body.status ?? "ativa",
      files: body.files ?? [],
    });

    return NextResponse.json({ song: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
