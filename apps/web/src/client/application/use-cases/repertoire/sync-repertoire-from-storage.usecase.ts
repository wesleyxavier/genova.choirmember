import type { Choir, Presentation, Song } from "@/shared/domain/entities/choir";
import type { SongFile } from "@/shared/domain/entities/song-file";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import { normalizeSearchText } from "@/shared/domain/services/song.service";
import { detectVoiceLabelFromPath } from "@/shared/domain/services/storage-path.service";

interface StorageProviderDto {
  id: string;
  name: string;
  configured: boolean;
}

interface StorageEntryDto {
  name: string;
  path: string;
  size: number;
  isFolder: boolean;
}

interface GroupedSongEntries {
  presentationName: string | null;
  songTitle: string;
  entries: StorageEntryDto[];
}

export interface SyncRepertoireResult {
  importedCount: number;
  errors: string[];
}

function parseEntryPath(entry: StorageEntryDto): {
  presentationName: string | null;
  songTitle: string;
  fileName: string;
} {
  const rawPath = (entry.path || entry.name).replace(/^\/+/, "").trim();
  const parts = rawPath
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (parts.length >= 3) {
    return {
      presentationName: parts[parts.length - 3],
      songTitle: parts[parts.length - 2],
      fileName: parts[parts.length - 1],
    };
  }

  if (parts.length === 2) {
    return {
      presentationName: null,
      songTitle: parts[0],
      fileName: parts[1],
    };
  }

  const fileName = parts[0] || entry.name.trim() || "Untitled";
  const songTitle = fileName.replace(/\.[^/.]+$/, "").trim() || "Untitled";
  return {
    presentationName: null,
    songTitle,
    fileName,
  };
}

function inferMimeType(fileName: string, type: "pdf" | "audio"): string {
  if (type === "pdf") {
    return "application/pdf";
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".m4a") || lower.endsWith(".mp4")) return "audio/mp4";
  if (lower.endsWith(".aac")) return "audio/aac";
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  return "audio/mpeg";
}

export class SyncRepertoireFromStorageUseCase {
  constructor(
    private readonly choirRepo: IChoirRepository,
    private readonly presentationRepo: IPresentationRepository,
    private readonly songRepo: ISongRepository,
    private readonly fetcher: typeof fetch = (...args) => globalThis.fetch(...args)
  ) {}

  async execute(choirSlug: string): Promise<SyncRepertoireResult> {
    const providersRes = await this.fetcher("/api/storage/providers");
    if (!providersRes.ok) {
      return {
        importedCount: 0,
        errors: [`Failed to fetch storage providers (${providersRes.status})`],
      };
    }

    const providersPayload = (await providersRes.json()) as {
      providers?: StorageProviderDto[];
    };
    const configuredProviders = (providersPayload.providers ?? []).filter(
      (provider) => provider.configured === true
    );

    if (configuredProviders.length === 0) {
      return { importedCount: 0, errors: [] };
    }

    const grouped = new Map<string, GroupedSongEntries>();
    const errors: string[] = [];

    for (const provider of configuredProviders) {
      const listRes = await this.fetcher(
        `/api/storage/list?provider=${encodeURIComponent(provider.id)}`
      );
      if (!listRes.ok) {
        let errorMessage = `${provider.name} (${listRes.status})`;
        try {
          const errPayload = (await listRes.json()) as { error?: string; message?: string };
          if (errPayload?.error) {
            errorMessage = `${provider.name}: ${errPayload.error}`;
          } else if (errPayload?.message) {
            errorMessage = `${provider.name}: ${errPayload.message}`;
          }
        } catch {
          // Ignore JSON parse errors on error response
        }
        errors.push(errorMessage);
        continue;
      }

      const listPayload = (await listRes.json()) as {
        entries?: StorageEntryDto[];
      };

      for (const entry of listPayload.entries ?? []) {
        if (entry.isFolder) {
          continue;
        }
        const parsed = parseEntryPath(entry);
        const groupKey = `${normalizeSearchText(parsed.presentationName ?? "")}::${normalizeSearchText(parsed.songTitle)}`;
        const existingGroup = grouped.get(groupKey);
        if (existingGroup) {
          existingGroup.entries.push(entry);
        } else {
          grouped.set(groupKey, {
            presentationName: parsed.presentationName,
            songTitle: parsed.songTitle,
            entries: [entry],
          });
        }
      }
    }

    if (grouped.size === 0) {
      return { importedCount: 0, errors };
    }

    const choir = await this.ensureChoir(choirSlug);
    const presentations = await this.presentationRepo.listByChoir(choir.id);
    const existingSongs = await this.songRepo.listByChoir(choir.id, false);
    let importedCount = 0;

    for (const group of grouped.values()) {
      const presentation = await this.ensurePresentation(
        choir.id,
        group.presentationName,
        presentations
      );

      const normalizedTitle = normalizeSearchText(group.songTitle);
      const existingSong = existingSongs.find((song) => {
        const titleMatches = normalizeSearchText(song.title) === normalizedTitle;
        if (!titleMatches) return false;
        return group.presentationName ? song.presentationId === presentation.id : true;
      });

      const now = new Date().toISOString();
      const songId = existingSong?.id ?? crypto.randomUUID();
      const nextFiles: SongFile[] = [...(existingSong?.files ?? [])];
      let addedFilesForSong = 0;

      for (const entry of group.entries) {
        const rawPath = (entry.path || entry.name).trim();
        const storageKey = rawPath.replace(/^\/+/, "");
        const duplicate = nextFiles.some(
          (file) => file.storageKey === storageKey || file.storageKey === rawPath
        );
        if (duplicate) {
          continue;
        }

        const { fileName } = parseEntryPath(entry);
        const detected = detectVoiceLabelFromPath(entry.path || entry.name);
        nextFiles.push({
          id: crypto.randomUUID(),
          songId,
          type: detected.type,
          label: detected.label,
          fileName,
          storageKey,
          mimeType: inferMimeType(fileName, detected.type),
          sizeBytes: entry.size ?? 0,
          active: true,
          uploadedAt: now,
        });
        addedFilesForSong += 1;
        importedCount += 1;
      }

      if (!existingSong || addedFilesForSong > 0) {
        const upsertedSong: Song = {
          id: songId,
          choirId: choir.id,
          presentationId: existingSong?.presentationId ?? presentation.id,
          title: existingSong?.title ?? group.songTitle,
          note: existingSong?.note ?? null,
          published: existingSong?.published ?? true,
          createdAt: existingSong?.createdAt ?? now,
          updatedAt: now,
          files: nextFiles,
        };
        await this.songRepo.save(upsertedSong);
        if (!existingSong) {
          existingSongs.push(upsertedSong);
        } else {
          const idx = existingSongs.findIndex((s) => s.id === existingSong.id);
          if (idx >= 0) existingSongs[idx] = upsertedSong;
        }
      }
    }

    return { importedCount, errors };
  }

  private async ensureChoir(choirSlug: string): Promise<Choir> {
    const existing = await this.choirRepo.findBySlug(choirSlug);
    if (existing) {
      return existing;
    }
    const created: Choir = {
      id: `coral-${choirSlug}`,
      slug: choirSlug,
      name: "Coral Jardim Alvorada",
      church: "IPB do Jardim Alvorada",
      conductorNote: null,
    };
    await this.choirRepo.save(created);
    return created;
  }

  private async ensurePresentation(
    choirId: string,
    presentationName: string | null,
    presentations: Presentation[]
  ): Promise<Presentation> {
    if (presentationName) {
      const normalized = normalizeSearchText(presentationName);
      const matched = presentations.find(
        (presentation) => normalizeSearchText(presentation.name) === normalized
      );
      if (matched) {
        return matched;
      }
      const created: Presentation = {
        id: crypto.randomUUID(),
        choirId,
        name: presentationName,
        status: presentations.length === 0 ? "current" : "past",
        order: presentations.length,
        driveUrl: null,
      };
      await this.presentationRepo.save(created);
      presentations.push(created);
      return created;
    }

    const currentOrFirst =
      presentations.find((presentation) => presentation.status === "current") ??
      presentations[0];
    if (currentOrFirst) {
      return currentOrFirst;
    }

    const defaultPresentation: Presentation = {
      id: crypto.randomUUID(),
      choirId,
      name: "Repertório Geral",
      status: "current",
      order: 0,
      driveUrl: null,
    };
    await this.presentationRepo.save(defaultPresentation);
    presentations.push(defaultPresentation);
    return defaultPresentation;
  }
}
