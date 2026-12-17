import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { AudioLabel, FileType } from "@/domain/constants/choir.constants";
import type { ImportJob, Song } from "@/domain/entities/choir";
import type { SongFile } from "@/domain/entities/song-file";
import { requireConductorSession } from "@/lib/auth/regente";
import { getActiveStorageGateway } from "@/server/di/storage.container";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";
import { MongoDriveConnectionRepository } from "@/server/infrastructure/db/mongodb-drive-connection.repository";
import { MongoImportJobRepository } from "@/server/infrastructure/db/mongodb-import-job.repository";
import {
  MongoSongRepository,
  normalizeSongTitle,
} from "@/server/infrastructure/db/mongodb-song.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const KIT_FOLDER_NAME = "Kit de Ensaio";
const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";

const driveConnectionRepo = new MongoDriveConnectionRepository();
const importJobRepo = new MongoImportJobRepository();
const songRepo = new MongoSongRepository();

interface DriveFileInput {
  id: string;
  name: string;
  mimeType?: string;
  size?: string | number;
  songTitle?: string;
}

interface ImportGoogleDriveRequestBody {
  choirId?: string;
  folderId?: string;
  folderName?: string;
  presentationId?: string;
  files?: DriveFileInput[];
}

function inferFileType(fileName: string, mimeType?: string): FileType | null {
  const lowerName = fileName.toLowerCase();
  const lowerMime = (mimeType ?? "").toLowerCase();

  if (lowerMime === "application/pdf" || lowerName.endsWith(".pdf")) {
    return "pdf";
  }

  if (
    lowerMime.startsWith("audio/") ||
    /\.(mp3|wav|m4a|aac|ogg|opus|flac)$/i.test(lowerName)
  ) {
    return "audio";
  }

  return null;
}

function inferAudioLabel(fileName: string): AudioLabel {
  const lower = fileName.toLowerCase();
  if (lower.includes("soprano")) return "Soprano";
  if (lower.includes("alto") || lower.includes("contralto")) return "Alto";
  if (lower.includes("tenor")) return "Tenor";
  if (lower.includes("bass") || lower.includes("baixo")) return "Bass";
  if (lower.includes("instrumental") || lower.includes("playback")) {
    return "Instrumental";
  }
  return "Full";
}

function inferSongTitle(fileName: string, explicitTitle?: string): string {
  if (explicitTitle?.trim()) {
    return explicitTitle.trim();
  }

  const withoutExt = fileName.replace(/\.[^.]+$/, "");
  const strippedVoice = withoutExt.replace(
    /\s*[-–_]\s*(soprano|alto|contralto|tenor|bass|baixo|instrumental|playback|full|partitura|pdf)$/i,
    ""
  );
  return strippedVoice.trim() || withoutExt.trim() || fileName;
}

function defaultMimeType(fileType: FileType, fileName: string, raw?: string): string {
  if (raw?.trim()) return raw.trim();
  if (fileType === "pdf") return "application/pdf";
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "wav") return "audio/wav";
  if (ext === "m4a" || ext === "aac") return "audio/mp4";
  if (ext === "ogg" || ext === "opus") return "audio/ogg";
  return "audio/mpeg";
}

async function getGoogleAccessToken(choirId: string): Promise<string> {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Google Drive OAuth client credentials are not configured");
  }

  const refreshToken =
    (await driveConnectionRepo.getDecryptedRefreshToken(
      choirId,
      "google-drive"
    )) ?? process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim();

  if (!refreshToken) {
    throw new Error("Google Drive is not connected for this choir");
  }

  const tokenRes = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Failed to refresh Google Drive token (${tokenRes.status})`);
  }

  const payload = (await tokenRes.json()) as { access_token?: string };
  if (!payload.access_token) {
    throw new Error("Google OAuth token response did not include access_token");
  }

  return payload.access_token;
}

async function listDriveFolderFiles(
  folderId: string,
  accessToken: string
): Promise<DriveFileInput[]> {
  const query = `'${folderId.replace(/'/g, "\\'")}' in parents and trashed = false`;
  const url = new URL(GOOGLE_DRIVE_FILES_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("fields", "files(id,name,mimeType,size)");
  url.searchParams.set("pageSize", "100");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to list Google Drive folder (${res.status})`);
  }

  const data = (await res.json()) as { files?: DriveFileInput[] };
  return data.files ?? [];
}

async function downloadDriveFile(
  fileId: string,
  accessToken: string
): Promise<Uint8Array> {
  const url = `${GOOGLE_DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to download Google Drive file ${fileId} (${res.status})`);
  }

  return new Uint8Array(await res.arrayBuffer());
}

export async function POST(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  let body: ImportGoogleDriveRequestBody;
  try {
    body = (await request.json()) as ImportGoogleDriveRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const choirId = body.choirId?.trim() || DEFAULT_CHOIR_ID;
  const folderId = body.folderId?.trim();
  const hasExplicitFiles = Array.isArray(body.files) && body.files.length > 0;

  if (!folderId && !hasExplicitFiles) {
    return NextResponse.json(
      { error: "folderId or files is required" },
      { status: 400 }
    );
  }

  try {
    const accessToken = await getGoogleAccessToken(choirId);
    const driveFiles = hasExplicitFiles
      ? body.files!
      : await listDriveFolderFiles(folderId!, accessToken);

    const job: ImportJob = await importJobRepo.create({
      choirId,
      source: "google-drive",
      folderId,
      folderName: body.folderName?.trim() || KIT_FOLDER_NAME,
      status: "running",
      totalFiles: driveFiles.length,
      processedFiles: 0,
      createdSongs: 0,
      errors: [],
    });

    const storageGateway = getActiveStorageGateway();
    if (storageGateway.createFolder) {
      try {
        await storageGateway.createFolder(KIT_FOLDER_NAME);
      } catch {
        // Folder may already exist
      }
    }

    const existingSongs = await songRepo.listByChoirWithOptions(choirId, {
      includeTrash: false,
    });
    const songsByNormTitle = new Map<string, Song>();
    for (const existing of existingSongs) {
      songsByNormTitle.set(
        existing.titleNorm ?? normalizeSongTitle(existing.title),
        existing
      );
    }

    const affectedSongsById = new Map<string, Song>();
    const errors: string[] = [];
    let processedFiles = 0;
    let createdSongs = 0;

    for (const driveFile of driveFiles) {
      const fileType = inferFileType(driveFile.name, driveFile.mimeType);
      if (!fileType) {
        continue;
      }

      try {
        const content = await downloadDriveFile(driveFile.id, accessToken);
        const songTitle = inferSongTitle(driveFile.name, driveFile.songTitle);
        const normTitle = normalizeSongTitle(songTitle);

        let song = songsByNormTitle.get(normTitle);
        const isNewSong = !song;
        const songId = song?.id ?? randomUUID();

        const storageKey = `${KIT_FOLDER_NAME}/${choirId}/${songId}/${driveFile.name}`;
        const uploaded = await storageGateway.upload({
          path: storageKey,
          content,
        });

        const now = new Date().toISOString();
        const mimeType = defaultMimeType(
          fileType,
          driveFile.name,
          driveFile.mimeType
        );
        const label =
          fileType === "pdf" ? "PDF" : inferAudioLabel(driveFile.name);

        const songFile: SongFile = {
          id: randomUUID(),
          songId,
          type: fileType,
          label,
          fileName: driveFile.name,
          storageKey: uploaded.path,
          mimeType,
          sizeBytes: uploaded.size,
          active: true,
          uploadedAt: now,
          original: {
            storageKey: uploaded.path,
            fileName: driveFile.name,
            mimeType,
            sizeBytes: uploaded.size,
          },
          conversion: {
            status: "pending",
            updatedAt: now,
          },
          source: {
            provider: "google-drive",
            externalId: driveFile.id,
          },
        };

        if (isNewSong) {
          song = await songRepo.create({
            id: songId,
            choirId,
            presentationId: body.presentationId?.trim() ?? "",
            title: songTitle,
            note: null,
            published: true,
            status: "ativa",
            files: [songFile],
          });
          createdSongs += 1;
        } else {
          const updatedFiles = [
            ...song!.files.filter((f) => f.fileName !== driveFile.name),
            songFile,
          ];
          const updatedSong: Song = {
            ...song!,
            files: updatedFiles,
          };
          await songRepo.save(updatedSong);
          song = (await songRepo.findById(updatedSong.id)) ?? updatedSong;
        }

        songsByNormTitle.set(normTitle, song);
        affectedSongsById.set(song.id, song);
        processedFiles += 1;
      } catch (err) {
        errors.push(
          `${driveFile.name}: ${err instanceof Error ? err.message : "Unknown error"}`
        );
      }
    }

    const finalStatus =
      errors.length > 0 && processedFiles === 0 ? "failed" : "completed";

    const updatedJob =
      (await importJobRepo.updateProgress(job.id, {
        status: finalStatus,
        processedFiles,
        createdSongs,
        errors,
      })) ?? job;

    return NextResponse.json(
      {
        job: updatedJob,
        songs: Array.from(affectedSongsById.values()),
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
