import type { SnapshotView } from "@/domain/entities/swr-result";
import { STORES, idbClear, idbGet, idbGetAll, idbPut, openChoirDb } from "./indexeddb-client";

export type { SnapshotView } from "@/domain/entities/swr-result";

export interface Snapshot<T = unknown> {
  key: string;
  data: T;
  savedAt: number;
}

type SnapshotParamValue = string | number | boolean | undefined;

/**
 * Key of one query: `<view>:<resource>:<sorted params>`.
 * Example: `conductor:songs:includeTrash=true`, `chorister:songs:`.
 */
export function buildSnapshotKey(
  view: SnapshotView,
  resource: string,
  params: Record<string, SnapshotParamValue> = {}
): string {
  const query = Object.keys(params)
    .filter((name) => params[name] !== undefined)
    .sort()
    .map((name) => `${name}=${String(params[name])}`)
    .join("&");
  return `${view}:${resource}:${query}`;
}

export async function getSnapshot<T = unknown>(key: string): Promise<Snapshot<T> | undefined> {
  return idbGet<Snapshot<T>>(STORES.SNAPSHOTS, key);
}

/** Replaces the whole snapshot of one query in one transaction and stamps `savedAt = now`. */
export async function replaceSnapshot<T>(key: string, data: T, now: number = Date.now()): Promise<void> {
  const record: Snapshot<T> = { key, data, savedAt: now };
  await idbPut(STORES.SNAPSHOTS, record);
}

/** Renews only the timestamp. A missing snapshot stays missing. */
export async function touchSnapshot(key: string, now: number = Date.now()): Promise<void> {
  await updateSavedAt(key, now);
}

/** Zeroes the timestamp so the next read revalidates. The data stays for the screen. */
export async function invalidateSnapshot(key: string): Promise<void> {
  await updateSavedAt(key, 0);
}

/** Every snapshot of the device (the list is small: one record per query). */
export async function listSnapshots(): Promise<Snapshot[]> {
  return idbGetAll<Snapshot>(STORES.SNAPSHOTS);
}

/** Splits `<view>:<resource>:<params>`. Returns null for a key of another shape. */
export function parseSnapshotKey(
  key: string
): { view: SnapshotView; resource: string; params: Record<string, string> } | null {
  const first = key.indexOf(":");
  const second = key.indexOf(":", first + 1);
  if (first < 0 || second < 0) return null;
  const view = key.slice(0, first);
  if (view !== "conductor" && view !== "chorister") return null;
  const params: Record<string, string> = {};
  for (const pair of key.slice(second + 1).split("&")) {
    if (!pair) continue;
    const [name, value = ""] = pair.split("=");
    params[name] = value;
  }
  return { view, resource: key.slice(first + 1, second), params };
}

/**
 * Replaces the data of a snapshot and keeps its `savedAt`. A local write does not renew the
 * timestamp (Q22): the next revalidation corrects what the API calculates. Missing snapshots stay missing.
 */
export async function patchSnapshotData<T>(key: string, transform: (data: T) => T): Promise<void> {
  const db = await openChoirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.SNAPSHOTS, "readwrite");
    const store = tx.objectStore(STORES.SNAPSHOTS);
    const read = store.get(key);
    read.onsuccess = () => {
      const current = read.result as Snapshot<T> | undefined;
      if (!current) return;
      const next = transform(current.data);
      if (next !== current.data) store.put({ ...current, data: next });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Snapshot transaction aborted"));
  });
}

export async function clearAllSnapshots(): Promise<void> {
  await idbClear(STORES.SNAPSHOTS);
}

async function updateSavedAt(key: string, savedAt: number): Promise<void> {
  const db = await openChoirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.SNAPSHOTS, "readwrite");
    const store = tx.objectStore(STORES.SNAPSHOTS);
    const read = store.get(key);
    read.onsuccess = () => {
      const current = read.result as Snapshot | undefined;
      if (current) store.put({ ...current, savedAt });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Snapshot transaction aborted"));
  });
}
