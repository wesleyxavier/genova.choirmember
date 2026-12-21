import type { Choir, Notice, Presentation, Song } from "@/domain/entities/choir";
import type { SwrResult, SwrStream } from "@/domain/entities/swr-result";

export function choirFixture(overrides: Partial<Choir> = {}): Choir {
  return {
    id: "default",
    slug: "default",
    name: "Coral Jardim Alvorada",
    church: "IPB Jardim Alvorada",
    conductorNote: null,
    voices: [],
    ...overrides,
  };
}

export function presentationFixture(overrides: Partial<Presentation> = {}): Presentation {
  return { id: "p1", choirId: "default", name: "Culto", status: "current", order: 1, driveUrl: null, ...overrides };
}

export function songFixture(overrides: Partial<Song> = {}): Song {
  return {
    id: "s1",
    choirId: "default",
    presentationId: "",
    title: "Hino Novo",
    note: null,
    published: true,
    updatedAt: "2026-12-20T10:00:00Z",
    createdAt: "2026-12-20T10:00:00Z",
    files: [],
    ...overrides,
  };
}

export function noticeFixture(overrides: Partial<Notice> = {}): Notice {
  return {
    id: "n1",
    choirId: "default",
    text: "Ensaio quinta",
    active: true,
    createdAt: "2026-12-20T10:00:00Z",
    updatedAt: "2026-12-20T10:00:00Z",
    ...overrides,
  };
}

/** A stream that yields the given results, in order. */
export async function* streamOf<T>(...results: Array<SwrResult<T>>): SwrStream<T> {
  for (const result of results) yield result;
}

export function cached<T>(data: T): SwrResult<T> {
  return { data, source: "cache", changed: false };
}

export function fresh<T>(data: T, changed = true): SwrResult<T> {
  return { data, source: "network", changed };
}

export async function collect<T>(stream: SwrStream<T>): Promise<Array<SwrResult<T>>> {
  const out: Array<SwrResult<T>> = [];
  for await (const item of stream) out.push(item);
  return out;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
