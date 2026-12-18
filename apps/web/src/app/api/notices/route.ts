import { NextRequest, NextResponse } from "next/server";
import {
  requireConductorSession,
  requireSession,
} from "@/server/auth/regente";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";
import { MongoNoticeRepository } from "@/server/infrastructure/db/mongodb-notice.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const noticeRepository = new MongoNoticeRepository();

export async function GET(request: NextRequest) {
  const auth = await requireSession(request);
  if (!auth.ok) return auth.response;

  try {
    const choirId =
      request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;
    const isConductor =
      auth.session.role === "conductor" && auth.session.mode === "conductor";

    const notices = await noticeRepository.listByChoir(choirId, {
      onlyActive: !isConductor,
    });
    return NextResponse.json({ notices }, { status: 200 });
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
    text?: string;
    active?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    const choirId = body.choirId?.trim() || DEFAULT_CHOIR_ID;
    if (body.id) {
      const existing = await noticeRepository.findById(body.id);
      if (existing) {
        const updated = {
          ...existing,
          text: body.text ?? existing.text,
          active: body.active !== undefined ? body.active : existing.active,
        };
        await noticeRepository.save(updated);
        return NextResponse.json({ notice: updated }, { status: 200 });
      }
    }

    const notice = await noticeRepository.create(
      choirId,
      body.text ?? "",
      body.active ?? true
    );
    return NextResponse.json({ notice }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
