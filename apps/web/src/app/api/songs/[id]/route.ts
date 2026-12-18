import { NextRequest, NextResponse } from "next/server";
import { requireConductorSession } from "@/server/auth/regente";
import { MongoSongRepository } from "@/server/infrastructure/db/mongodb-song.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const songRepository = new MongoSongRepository();

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  try {
    const { id } = await context.params;
    const trashed = await songRepository.softDelete(id);
    if (!trashed) {
      return NextResponse.json({ error: "Song not found" }, { status: 404 });
    }
    return NextResponse.json({ song: trashed }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  let body: { action?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    if (body.action === "restore") {
      const restored = await songRepository.restore(id);
      if (!restored) {
        return NextResponse.json({ error: "Song not found" }, { status: 404 });
      }
      return NextResponse.json({ song: restored }, { status: 200 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}
