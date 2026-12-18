import { NextRequest, NextResponse } from "next/server";
import type { Song, SongStatus } from "@/shared/domain/entities/choir";
import type { SongFile } from "@/shared/domain/entities/song-file";
import {
  requireConductorSession,
  requireSession,
} from "@/server/auth/regente";
import { listChoristerSongsUseCase } from "@/server/di/files.container";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";
import { MongoSongRepository } from "@/server/infrastructure/db/mongodb-song.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const songRepository = new MongoSongRepository();
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function parseOptionalDate(value: unknown): string | null | undefined | false {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return typeof value === "string" && DATE_PATTERN.test(value) ? value : false;
}

export async function GET(request: NextRequest) {
  const auth = await requireSession(request);
  if (!auth.ok) return auth.response;

  try {
    const choirId =
      request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;
    // `audience=chorister` lets the offline sync ask for the chorister view explicitly.
    const isConductor =
      request.nextUrl.searchParams.get("audience") !== "chorister" &&
      auth.session.role === "conductor" &&
      auth.session.mode === "conductor";

    if (!isConductor) {
      const onlyActive =
        request.nextUrl.searchParams.get("onlyActive") === "true";
      const songs = await listChoristerSongsUseCase.execute(choirId, {
        includeAvailable: !onlyActive,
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
    activeFrom?: unknown;
    activeUntil?: unknown;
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

  const activeFrom = parseOptionalDate(body.activeFrom);
  const activeUntil = parseOptionalDate(body.activeUntil);
  if (activeFrom === false || activeUntil === false) {
    return NextResponse.json(
      { error: "Active period dates must follow YYYY-MM-DD" },
      { status: 400 }
    );
  }
  if (activeFrom && activeUntil && activeUntil < activeFrom) {
    return NextResponse.json(
      { error: "activeUntil cannot be earlier than activeFrom" },
      { status: 400 }
    );
  }

  try {
    const choirId = body.choirId?.trim() || DEFAULT_CHOIR_ID;

    if (body.id) {
      const existing = await songRepository.findById(body.id);
      if (existing) {
        const nextFrom =
          activeFrom !== undefined ? activeFrom : (existing.activeFrom ?? null);
        const nextUntil =
          activeUntil !== undefined ? activeUntil : (existing.activeUntil ?? null);
        if (nextFrom && nextUntil && nextUntil < nextFrom) {
          return NextResponse.json(
            { error: "activeUntil cannot be earlier than activeFrom" },
            { status: 400 }
          );
        }
        const updated: Song = {
          ...existing,
          presentationId:
            body.presentationId !== undefined
              ? body.presentationId
              : existing.presentationId,
          title: body.title,
          note: body.note !== undefined ? body.note : existing.note,
          published:
            body.published !== undefined ? body.published : existing.published,
          status: body.status ?? existing.status,
          activeFrom: nextFrom,
          activeUntil: nextUntil,
        };
        // Files are written only by POST /api/songs/:id/files.
        await songRepository.saveMetadata(updated);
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
      activeFrom: activeFrom ?? null,
      activeUntil: activeUntil ?? null,
      files: body.files ?? [],
    });

    return NextResponse.json({ song: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
