import { NextRequest, NextResponse } from "next/server";
import type { Presentation, PresentationSongRef } from "@/shared/domain/entities/choir";
import type { PresentationStatus } from "@/shared/domain/constants/choir.constants";
import {
  requireConductorSession,
  requireSession,
} from "@/server/auth/regente";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";
import { MongoPresentationRepository } from "@/server/infrastructure/db/mongodb-presentation.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const presentationRepository = new MongoPresentationRepository();

/** Optional field: absent keeps the stored value, null or "" clears it. */
function optionalField(value: unknown, pattern: RegExp): string | null | undefined | false {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return typeof value === "string" && pattern.test(value) ? value : false;
}

const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function parseDatesField(
  datesValue: unknown,
  singleDate: string | null | undefined
): string[] | undefined | false {
  if (datesValue !== undefined) {
    if (!Array.isArray(datesValue) || datesValue.length === 0) return false;
    const cleaned: string[] = [];
    for (const entry of datesValue) {
      if (typeof entry !== "string" || !DATE_PATTERN.test(entry)) return false;
      if (!cleaned.includes(entry)) cleaned.push(entry);
    }
    return cleaned.sort();
  }
  if (typeof singleDate === "string") return [singleDate];
  if (singleDate === null) return [];
  return undefined;
}

export async function GET(request: NextRequest) {
  const auth = await requireSession(request);
  if (!auth.ok) return auth.response;

  try {
    const choirId =
      request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;
    const isConductor =
      request.nextUrl.searchParams.get("audience") !== "chorister" &&
      auth.session.role === "conductor" &&
      auth.session.mode === "conductor";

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
    date?: unknown;
    dates?: unknown;
    time?: unknown;
    activeFrom?: unknown;
    activeUntil?: unknown;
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

  const date = optionalField(body.date, DATE_PATTERN);
  const time = optionalField(body.time, TIME_PATTERN);
  const activeFrom = optionalField(body.activeFrom, DATE_PATTERN);
  const activeUntil = optionalField(body.activeUntil, DATE_PATTERN);
  if (date === false || time === false || activeFrom === false || activeUntil === false) {
    return NextResponse.json(
      { error: "Dates must be YYYY-MM-DD and time must be HH:mm" },
      { status: 400 }
    );
  }

  const parsedDates = parseDatesField(body.dates, date);
  if (parsedDates === false) {
    return NextResponse.json(
      { error: "Presentation requires at least one valid YYYY-MM-DD date" },
      { status: 400 }
    );
  }

  try {
    const choirId = body.choirId?.trim() || DEFAULT_CHOIR_ID;

    if (body.id) {
      const existing = await presentationRepository.findById(body.id);
      if (existing) {
        const nextDates =
          parsedDates !== undefined
            ? parsedDates
            : (existing.dates ?? (existing.date ? [existing.date] : []));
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
          dates: nextDates,
          date: nextDates[0] ?? null,
          time: time !== undefined ? time : (existing.time ?? null),
          activeFrom: nextFrom,
          activeUntil: nextUntil,
        };
        await presentationRepository.save(updated);
        return NextResponse.json({ presentation: updated }, { status: 200 });
      }
    }

    if (activeFrom && activeUntil && activeUntil < activeFrom) {
      return NextResponse.json(
        { error: "activeUntil cannot be earlier than activeFrom" },
        { status: 400 }
      );
    }

    const initialDates = parsedDates ?? [];
    const created = await presentationRepository.create({
      id: body.id,
      choirId,
      name: body.name,
      status: body.status ?? "current",
      order: body.order ?? 1,
      driveUrl: body.driveUrl ?? null,
      published: body.published ?? false,
      songs: body.songs ?? [],
      dates: initialDates,
      date: initialDates[0] ?? null,
      time: time ?? null,
      activeFrom: activeFrom ?? null,
      activeUntil: activeUntil ?? null,
    });

    return NextResponse.json({ presentation: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
