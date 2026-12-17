"use client";

import { OPEN_PIN_MODAL_EVENT } from "@/application/hooks/use-user-role";
import type { PresentationStatus } from "@/domain/constants/choir.constants";
import type {
  Choir,
  ChoirVoice,
  Notice,
  Presentation,
  PresentationSongRef,
  Song,
  SongStatus,
} from "@/domain/entities/choir";
import type { SongFile } from "@/domain/entities/song-file";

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

export interface ImportTrackDraft {
  id: string;
  fileName: string;
  label: string;
  type: "pdf" | "audio";
  sizeBytes: number;
  storageKey?: string;
  included: boolean;
  status: "pending" | "done" | "error";
  error?: string;
}

export interface ImportSongDraft {
  id: string;
  title: string;
  included: boolean;
  targetSongId?: string;
  tracks: ImportTrackDraft[];
}

export interface ImportJobRecord {
  id: string;
  source: "google-drive" | "dropbox" | "local";
  folderPath: string;
  folderName: string;
  status: "review" | "running" | "completed" | "partial_error";
  createdAt: string;
  updatedAt: string;
  songs: ImportSongDraft[];
  errors: string[];
}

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
    const res = await fetch(url, { cache: "no-store" });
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
  const res = await fetch(url, {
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
  files?: SongFile[];
}): Promise<Song> {
  const res = await mutateJson<{ song: Song }>("/api/songs", "POST", payload);
  return res.song;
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
