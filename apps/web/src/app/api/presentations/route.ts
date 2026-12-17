import { NextRequest, NextResponse } from "next/server";
import type { Presentation, PresentationSongRef } from "@/domain/entities/choir";
import type { PresentationStatus } from "@/domain/constants/choir.constants";
import {
  isConductorAuthenticated,
  requireConductorSession,
} from "@/lib/auth/regente";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";
import { MongoPresentationRepository } from "@/server/infrastructure/db/mongodb-presentation.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const presentationRepository = new MongoPresentationRepository();

export async function GET(request: NextRequest) {
  try {
    const choirId =
      request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;
    const isConductor = await isConductorAuthenticated(request);

    const presentations = await presentationRepository.listByChoirWithOptions(
      choirId,
      { onlyPublished: !isConductor }
    );
    return NextResponse.json({ presentations }, { status: 200 });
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
    name?: string;
    status?: PresentationStatus;
    order?: number;
    driveUrl?: string | null;
    published?: boolean;
    songs?: PresentationSongRef[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
    return NextResponse.json(
      { error: "Presentation name is required" },
      { status: 400 }
    );
  }

  try {
    const choirId = body.choirId?.trim() || DEFAULT_CHOIR_ID;

    if (body.id) {
      const existing = await presentationRepository.findById(body.id);
      if (existing) {
        const updated: Presentation = {
          ...existing,
          name: body.name,
          status: body.status ?? existing.status,
          order: body.order ?? existing.order,
          driveUrl:
            body.driveUrl !== undefined ? body.driveUrl : existing.driveUrl,
          published:
            body.published !== undefined ? body.published : existing.published,
          songs: body.songs !== undefined ? body.songs : existing.songs,
        };
        await presentationRepository.save(updated);
        return NextResponse.json({ presentation: updated }, { status: 200 });
      }
    }

    const created = await presentationRepository.create({
      id: body.id,
      choirId,
      name: body.name,
      status: body.status ?? "current",
      order: body.order ?? 1,
      driveUrl: body.driveUrl ?? null,
      published: body.published ?? true,
      songs: body.songs ?? [],
    });

    return NextResponse.json({ presentation: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
