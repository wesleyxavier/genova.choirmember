import { NextRequest, NextResponse } from "next/server";
import type { ChoirVoice } from "@/shared/domain/entities/choir";
import { requireConductorSession, requireSession } from "@/server/auth/regente";
import {
  DEFAULT_CHOIR_ID,
  MongoChoirRepository,
} from "@/server/infrastructure/db/mongodb-choir.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const choirRepository = new MongoChoirRepository();

export async function GET(request: NextRequest) {
  const auth = await requireSession(request);
  if (!auth.ok) return auth.response;

  try {
    const choirId =
      request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;
    const choir = await choirRepository.getOrCreateDefault(choirId);
    return NextResponse.json({ choir }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  let body: {
    choirId?: string;
    name?: string;
    church?: string;
    regenteName?: string;
    conductorNote?: string | null;
    voices?: ChoirVoice[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    const choirId = body.choirId?.trim() || DEFAULT_CHOIR_ID;
    const updated = await choirRepository.updateProfile(choirId, {
      name: body.name,
      church: body.church,
      regenteName: body.regenteName,
      conductorNote: body.conductorNote,
      voices: body.voices,
    });
    return NextResponse.json({ choir: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
