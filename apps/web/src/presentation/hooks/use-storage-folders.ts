import { apiFetch } from "@/infrastructure/http/api-fetch";

import { useCallback, useEffect, useState } from "react";

export interface StorageFolderEntry {
  name: string;
  path: string;
  isFolder: boolean;
}

export type CreateFolderResult =
  | { ok: true; path: string }
  | { ok: false; error: string };

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, "").trim();
}

export function extractUniqueFolders(
  entries: StorageFolderEntry[],
  currentPath = ""
): string[] {
  const seen = new Set<string>();
  const base = trimSlashes(currentPath);
  const basePrefix = base ? `${base.toLowerCase()}/` : "";

  for (const entry of entries) {
    if (!entry.isFolder) continue;
    const raw = trimSlashes(entry.path || entry.name);
    if (!raw) continue;

    if (base) {
      if (raw.toLowerCase() === base.toLowerCase()) continue;
      const relative = raw.toLowerCase().startsWith(basePrefix)
        ? raw.slice(base.length + 1)
        : raw;
      const firstSegment = relative.split("/")[0]?.trim();
      if (firstSegment) {
        seen.add(`${base}/${firstSegment}`);
      }
    } else {
      const firstSegment = raw.split("/")[0]?.trim();
      if (firstSegment) {
        seen.add(firstSegment);
      }
    }
  }

  return Array.from(seen);
}

export function useStorageFolders(providerId: string | null, currentPath = "") {
  const [folders, setFolders] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedPath = trimSlashes(currentPath);

  const fetchFolders = useCallback(
    async (signal?: { active: boolean }) => {
      if (!providerId) {
        setFolders([]);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch(
          `/api/storage/list?provider=${encodeURIComponent(providerId)}&path=${encodeURIComponent(normalizedPath)}`
        );
        const data = (await res.json().catch(() => ({}))) as {
          entries?: StorageFolderEntry[];
          error?: string;
        };
        if (signal && !signal.active) return;

        if (!res.ok) {
          setFolders([]);
          setError(data.error ?? `HTTP ${res.status}`);
          return;
        }

        setFolders(extractUniqueFolders(data.entries ?? [], normalizedPath));
      } catch (err) {
        if (signal && !signal.active) return;
        setFolders([]);
        setError(err instanceof Error ? err.message : "Failed to load folders");
      } finally {
        if (!signal || signal.active) {
          setLoading(false);
        }
      }
    },
    [providerId, normalizedPath]
  );

  useEffect(() => {
    const signal = { active: true };
    void fetchFolders(signal);
    return () => {
      signal.active = false;
    };
  }, [fetchFolders]);

  const refresh = useCallback(() => {
    return fetchFolders();
  }, [fetchFolders]);

  const createFolder = useCallback(
    async (newFolderPath: string): Promise<CreateFolderResult> => {
      if (!providerId) {
        const msg = "Storage provider is not configured";
        setError(msg);
        return { ok: false, error: msg };
      }

      const cleanPath = trimSlashes(newFolderPath);
      if (!cleanPath) {
        const msg = "Folder path is required";
        setError(msg);
        return { ok: false, error: msg };
      }

      setError(null);
      try {
        const res = await apiFetch("/api/storage/folder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider: providerId, path: cleanPath }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          path?: string;
          error?: string;
        };

        if (!res.ok) {
          const msg = data.error ?? `HTTP ${res.status}`;
          setError(msg);
          return { ok: false, error: msg };
        }

        await fetchFolders();
        return { ok: true, path: trimSlashes(data.path ?? cleanPath) };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to create folder";
        setError(msg);
        return { ok: false, error: msg };
      }
    },
    [providerId, fetchFolders]
  );

  return { folders, loading, error, refresh, createFolder };
}
