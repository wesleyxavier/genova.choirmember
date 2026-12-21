
import { OPEN_PIN_MODAL_EVENT } from "@/domain/constants/session.constants";
import { SONG_FILES_CACHE } from "@/domain/constants/offline.constants";
import { MAX_AUDIO_BYTES, MAX_PDF_BYTES, type PresentationStatus } from "@/domain/constants/choir.constants";
import { FileLimitError } from "@/domain/errors/domain.error";
import { apiFetch } from "@/infrastructure/http/api-fetch";
import { IDEMPOTENCY_HEADER, createIdempotencyKey } from "@/infrastructure/http/idempotency";
import type {
  Choir,
  ChoirVoice,
  Notice,
  Presentation,
  PresentationSongRef,
  Song,
  SongStatus,
} from "@/domain/entities/choir";

export class UnauthorizedSessionError extends Error {
  constructor(message = "Session expired") {
    super(message);
    this.name = "UnauthorizedSessionError";
  }
}

export const CHORISTER_PROFILE_KEY = "choirmember_chorister_profile_v1";
export const IMPORT_JOBS_KEY = "choirmember_import_jobs_v1";
const CACHE_PREFIX = "choirmember_v3_cache_";

export interface ChoristerProfile {
  name?: string;
  voiceId?: string;
  voiceName?: string;
  unknownVoice?: boolean;
  onboarded?: boolean;
}

import type { ImportJobRecord } from "@/domain/entities/import-job";

export type {
  ImportJobRecord,
  ImportSongDraft,
  ImportTrackDraft,
} from "@/domain/entities/import-job";

function readCache<T>(key: string): T | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, value: T): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export function getChoristerProfile(): ChoristerProfile {
  if (typeof window === "undefined" || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(CHORISTER_PROFILE_KEY);
    return raw ? (JSON.parse(raw) as ChoristerProfile) : {};
  } catch {
    return {};
  }
}

export function saveChoristerProfile(profile: ChoristerProfile): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(CHORISTER_PROFILE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent("choirmember-profile-change", { detail: profile }));
  } catch {
    // Ignore storage errors
  }
}

export function clearChoristerProfile(): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CHORISTER_PROFILE_KEY);
    window.dispatchEvent(new CustomEvent("choirmember-profile-change", { detail: {} }));
  } catch {
    // Ignore storage errors
  }
}

export function listImportJobs(): ImportJobRecord[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(IMPORT_JOBS_KEY);
    const parsed = raw ? (JSON.parse(raw) as ImportJobRecord[]) : [];
    return parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export function getImportJobById(jobId: string): ImportJobRecord | null {
  return listImportJobs().find((j) => j.id === jobId) ?? null;
}

export function saveImportJob(job: ImportJobRecord): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  const all = listImportJobs().filter((j) => j.id !== job.id);
  all.unshift(job);
  try {
    window.localStorage.setItem(IMPORT_JOBS_KEY, JSON.stringify(all.slice(0, 30)));
  } catch {
    // Ignore storage errors
  }
}

async function fetchJsonWithOfflineFallback<T>(
  url: string,
  cacheKey: string
): Promise<{ data: T; fromCache: boolean }> {
  try {
    const res = await apiFetch(url, { cache: "no-store" });
    if (res.status === 401) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(OPEN_PIN_MODAL_EVENT, { detail: { expired: true } }));
      }
      throw new UnauthorizedSessionError();
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as T;
    writeCache(cacheKey, data);
    return { data, fromCache: false };
  } catch (err) {
    const cached = readCache<T>(cacheKey);
    if (cached !== null && typeof navigator !== "undefined" && !navigator.onLine) {
      return { data: cached, fromCache: true };
    }
    throw err;
  }
}

async function mutateJson<T>(url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  const res = await apiFetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(OPEN_PIN_MODAL_EVENT, { detail: { expired: true } }));
    }
    throw new UnauthorizedSessionError();
  }

  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(payload.error || `HTTP ${res.status}`);
  }
  return payload;
}

export async function fetchChoir(): Promise<{ choir: Choir; fromCache: boolean }> {
  const res = await fetchJsonWithOfflineFallback<{ choir: Choir }>("/api/choir", "choir");
  return { choir: res.data.choir, fromCache: res.fromCache };
}

export async function updateChoirProfile(payload: {
  choirId?: string;
  name?: string;
  church?: string;
  regenteName?: string;
  conductorNote?: string | null;
  voices?: ChoirVoice[];
}): Promise<Choir> {
  const res = await mutateJson<{ choir: Choir }>("/api/choir", "POST", payload);
  writeCache("choir", { choir: res.choir });
  return res.choir;
}

export async function fetchPresentations(): Promise<{
  presentations: Presentation[];
  fromCache: boolean;
}> {
  const res = await fetchJsonWithOfflineFallback<{ presentations: Presentation[] }>(
    "/api/presentations",
    "presentations"
  );
  return { presentations: res.data.presentations ?? [], fromCache: res.fromCache };
}

export async function savePresentationApi(payload: {
  id?: string;
  choirId?: string;
  name: string;
  status?: PresentationStatus;
  order?: number;
  driveUrl?: string | null;
  published?: boolean;
  songs?: PresentationSongRef[];
  date?: string | null;
  dates?: string[];
  time?: string | null;
  activeFrom?: string | null;
  activeUntil?: string | null;
}): Promise<Presentation> {
  const res = await mutateJson<{ presentation: Presentation }>(
    "/api/presentations",
    "POST",
    payload
  );
  return res.presentation;
}

export async function fetchSongs(options?: {
  trashOnly?: boolean;
  includeTrash?: boolean;
}): Promise<{ songs: Song[]; fromCache: boolean }> {
  const params = new URLSearchParams();
  if (options?.trashOnly) params.set("trashOnly", "true");
  if (options?.includeTrash) params.set("includeTrash", "true");
  const qs = params.toString();
  const url = qs ? `/api/songs?${qs}` : "/api/songs";
  const cacheKey = options?.trashOnly ? "songs_trash" : "songs";
  const res = await fetchJsonWithOfflineFallback<{ songs: Song[] }>(url, cacheKey);
  return { songs: res.data.songs ?? [], fromCache: res.fromCache };
}

export async function saveSongApi(payload: {
  id?: string;
  choirId?: string;
  presentationId?: string;
  title: string;
  note?: string | null;
  published?: boolean;
  status?: SongStatus;
  activeFrom?: string | null;
  activeUntil?: string | null;
}): Promise<Song> {
  const res = await mutateJson<{ song: Song }>("/api/songs", "POST", payload);
  return res.song;
}

export interface UploadSongFileInput {
  songId: string;
  content: Blob;
  fileName: string;
  type: "pdf" | "audio";
  label: string;
  voiceId?: string;
  /** Audio length in seconds, when the browser could read it. */
  durationSec?: number;
  /** Stable id: sending the same id twice attaches the file only once. */
  fileId?: string;
  /** "slot" replaces the active file of the label; "same-name" only replaces a file with the same name. */
  replace?: "slot" | "same-name";
}

export interface UploadAuthorizeResponse {
  key: string;
  uploadUrl: string;
  uploadToken: string;
  headers?: Record<string, string>;
  expiresAt: string;
}

export interface DownloadUrlResponse {
  url: string;
  expiresAt: string;
}

const downloadUrlCache = new Map<string, { url: string; expiresAtMs: number }>();

/** Clears the cached signed download URLs (used on tests and renewal). */
export function clearDownloadUrlCache(storageKey?: string): void {
  if (storageKey) {
    downloadUrlCache.delete(storageKey);
  } else {
    downloadUrlCache.clear();
  }
}

async function authorizeUpload(input: UploadSongFileInput): Promise<UploadAuthorizeResponse> {
  const mimeType =
    input.type === "pdf"
      ? "application/pdf"
      : (input.content.type || "audio/mp4").split(";")[0].trim().toLowerCase();
  const res = await apiFetch(
    `/api/songs/${encodeURIComponent(input.songId)}/files/authorize`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: input.type,
        label: input.label,
        voiceId: input.voiceId,
        replace: input.replace,
        durationSec: input.durationSec,
        fileName: input.fileName,
        mimeType,
        sizeBytes: input.content.size,
      }),
    }
  );
  if (res.status === 401) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(OPEN_PIN_MODAL_EVENT, { detail: { expired: true } }));
    }
    throw new UnauthorizedSessionError();
  }
  const payload = (await res.json().catch(() => ({}))) as {
    error?: string;
  } & Partial<UploadAuthorizeResponse>;
  if (!res.ok || !payload.key || !payload.uploadUrl) {
    throw new Error(payload.error || `HTTP ${res.status}`);
  }
  return payload as UploadAuthorizeResponse;
}

/**
 * Direct-to-Blob upload in 3 steps: authorize, PUT straight to bucket (renews once
 * on 401/403 expiry) and confirm with `Idempotency-Key`.
 */
export async function uploadSongFileApi(
  input: UploadSongFileInput,
  fetchDirect: typeof fetch = globalThis.fetch
): Promise<Song> {
  const maxBytes = input.type === "pdf" ? MAX_PDF_BYTES : MAX_AUDIO_BYTES;
  if (input.content.size > maxBytes) {
    throw new FileLimitError("File must be at most 4.5 MB.");
  }

  let auth = await authorizeUpload(input);
  let putRes = await fetchDirect(auth.uploadUrl, {
    method: "PUT",
    headers: auth.headers ?? { "content-type": input.content.type || "application/octet-stream" },
    body: input.content,
  });

  // Renew expired upload credential once and retry PUT.
  if (putRes.status === 401 || putRes.status === 403) {
    auth = await authorizeUpload(input);
    putRes = await fetchDirect(auth.uploadUrl, {
      method: "PUT",
      headers: auth.headers ?? { "content-type": input.content.type || "application/octet-stream" },
      body: input.content,
    });
  }

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => "");
    throw new Error(errText || `Upload failed with HTTP ${putRes.status}`);
  }

  const mimeType =
    input.type === "pdf"
      ? "application/pdf"
      : (input.content.type || "audio/mp4").split(";")[0].trim().toLowerCase();
  const confirmKey = createIdempotencyKey();
  const res = await apiFetch(`/api/songs/${encodeURIComponent(input.songId)}/files/confirm`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      [IDEMPOTENCY_HEADER]: confirmKey,
    },
    body: JSON.stringify({
      key: auth.key,
      type: input.type,
      label: input.label,
      voiceId: input.voiceId,
      fileId: input.fileId,
      replace: input.replace,
      durationSec: input.durationSec,
      fileName: input.fileName,
      mimeType,
    }),
  });

  if (res.status === 401) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(OPEN_PIN_MODAL_EVENT, { detail: { expired: true } }));
    }
    throw new UnauthorizedSessionError();
  }

  const payload = (await res.json().catch(() => ({}))) as { error?: string; song?: Song };
  if (!res.ok || !payload.song) {
    throw new Error(payload.error || `HTTP ${res.status}`);
  }
  return payload.song;
}

/** Deletes a single file from a song (object first, then catalog row). */
export async function deleteSongFileApi(songId: string, fileId: string): Promise<Song> {
  const res = await apiFetch(
    `/api/songs/${encodeURIComponent(songId)}/files/${encodeURIComponent(fileId)}`,
    {
      method: "DELETE",
      headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() },
    }
  );
  if (res.status === 401) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(OPEN_PIN_MODAL_EVENT, { detail: { expired: true } }));
    }
    throw new UnauthorizedSessionError();
  }
  const payload = (await res.json().catch(() => ({}))) as { error?: string; song?: Song };
  if (!res.ok || !payload.song) {
    throw new Error(payload.error || `HTTP ${res.status}`);
  }
  return payload.song;
}

/** Bytes used by the stored files. Conductor only. */
export async function fetchStorageUsage(): Promise<number | null> {
  try {
    const res = await apiFetch("/api/storage/usage", { cache: "no-store" });
    if (!res.ok) return null;
    const body = (await res.json()) as { totalBytes?: number };
    return typeof body.totalBytes === "number" ? body.totalBytes : null;
  } catch {
    return null;
  }
}

/** Synthetic local cache key (matched by the service worker for Range 206 offline playback). */
export function songFileUrl(storageKey: string): string {
  return `/api/files/${encodeURIComponent(storageKey)}`;
}

export class SongFileUnavailableError extends Error {
  constructor() {
    super("File unavailable");
    this.name = "SongFileUnavailableError";
  }
}

/** Fetches a short-lived signed download URL from `GET /api/files/{key}/url`. */
export async function fetchSongFileDownloadUrl(
  storageKey: string,
  audience: "conductor" | "chorister" = "conductor",
  forceRefresh = false
): Promise<string> {
  const now = Date.now();
  if (!forceRefresh) {
    const cached = downloadUrlCache.get(storageKey);
    if (cached && cached.expiresAtMs - 5_000 > now) {
      return cached.url;
    }
  }
  const res = await apiFetch(`${songFileUrl(storageKey)}/url`, { cache: "no-store" });
  if (res.status === 401) {
    if (audience === "conductor" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(OPEN_PIN_MODAL_EVENT, { detail: { expired: true } }));
    }
    throw new UnauthorizedSessionError();
  }
  if (res.status === 404) throw new SongFileUnavailableError();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const payload = (await res.json()) as DownloadUrlResponse;
  if (!payload.url) throw new SongFileUnavailableError();
  const parsedExpiry = Date.parse(payload.expiresAt);
  downloadUrlCache.set(storageKey, {
    url: payload.url,
    expiresAtMs: Number.isFinite(parsedExpiry) ? parsedExpiry : now + 60_000,
  });
  return payload.url;
}

/**
 * Checks offline Cache Storage first (zero API call when cached), otherwise
 * requests a signed URL and downloads straight from the bucket (renews once on 401/403).
 */
export async function fetchSongFileBlob(
  storageKey: string,
  audience: "conductor" | "chorister" = "conductor",
  fetchDirect: typeof fetch = globalThis.fetch
): Promise<Blob> {
  const cacheKey = songFileUrl(storageKey);
  if (typeof window !== "undefined" && "caches" in window) {
    try {
      const cache = await caches.open(SONG_FILES_CACHE);
      const cached = await cache.match(cacheKey, { ignoreVary: true });
      if (cached) return cached.blob();
    } catch {
      // Fall through to network
    }
  }

  let signedUrl = await fetchSongFileDownloadUrl(storageKey, audience, false);
  let res = await fetchDirect(signedUrl, { cache: "no-store" });
  if (res.status === 401 || res.status === 403) {
    signedUrl = await fetchSongFileDownloadUrl(storageKey, audience, true);
    res = await fetchDirect(signedUrl, { cache: "no-store" });
  }
  if (res.status === 404) throw new SongFileUnavailableError();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}

export async function softDeleteSongApi(id: string): Promise<Song> {
  const res = await mutateJson<{ song: Song }>(`/api/songs/${encodeURIComponent(id)}`, "DELETE");
  return res.song;
}

export async function restoreSongApi(id: string): Promise<Song> {
  const res = await mutateJson<{ song: Song }>(`/api/songs/${encodeURIComponent(id)}`, "PATCH", {
    action: "restore",
  });
  return res.song;
}

export async function purgeTrashApi(payload: {
  ids?: string[];
  purgeExpired?: boolean;
  choirId?: string;
}): Promise<{ purgedCount: number; purgedIds: string[] }> {
  return mutateJson<{ purgedCount: number; purgedIds: string[] }>(
    "/api/trash/purge",
    "POST",
    payload
  );
}

export async function fetchNotices(): Promise<{ notices: Notice[]; fromCache: boolean }> {
  const res = await fetchJsonWithOfflineFallback<{ notices: Notice[] }>("/api/notices", "notices");
  return { notices: res.data.notices ?? [], fromCache: res.fromCache };
}

export async function saveNoticeApi(payload: {
  id?: string;
  choirId?: string;
  text: string;
  active?: boolean;
}): Promise<Notice> {
  const res = await mutateJson<{ notice: Notice }>("/api/notices", "POST", payload);
  return res.notice;
}

export function formatGreetingByHour(
  t: {
    welcome: {
      greetingMorning: string;
      greetingAfternoon: string;
      greetingEvening: string;
    };
  },
  hour: number = new Date().getHours()
): string {
  if (hour >= 5 && hour < 12) return t.welcome.greetingMorning;
  if (hour >= 12 && hour < 18) return t.welcome.greetingAfternoon;
  return t.welcome.greetingEvening;
}
