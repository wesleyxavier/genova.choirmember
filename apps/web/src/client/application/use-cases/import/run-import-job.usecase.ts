import type { AudioLabel } from "@/shared/domain/constants/choir.constants";
import type { ImportJobRecord, ImportSongDraft, ImportTrackDraft } from "@/shared/domain/entities/import-job";
import type { IImportStaging } from "@/shared/domain/interfaces/iimport-staging";
import { normalizeSearchText } from "@/shared/domain/services/song.service";

export interface ImportUpload {
  songId: string;
  content: Blob;
  fileName: string;
  type: "pdf" | "audio";
  label: string;
  fileId: string;
  replace: "slot" | "same-name";
  durationSec?: number;
}

export interface RunImportJobDeps {
  staging: IImportStaging;
  listSongs(): Promise<{ id: string; title: string }[]>;
  createSong(title: string, presentationId?: string): Promise<{ id: string }>;
  /** Returns the id of the presentation with this name, creating it when needed. */
  resolvePresentationId(name: string): Promise<string>;
  /** Links imported songs to a presentation via presentation.songs[] without locking song.presentationId. */
  linkSongsToPresentation?(presentationId: string, songIds: string[]): Promise<void>;
  uploadFile(input: ImportUpload): Promise<void>;
  convertAudio(
    file: File,
    label: AudioLabel
  ): Promise<{ blob: Blob; fileName: string; mimeType: string; durationSec?: number }>;
  /** Persists the job after every change, so a reload or a retry resumes from here. */
  onChange(job: ImportJobRecord): void;
}

export interface RunImportJobResult {
  job: ImportJobRecord;
  /** True when at least one pending file is no longer in the browser. */
  missingFiles: boolean;
}

export class RunImportJobUseCase {
  constructor(private readonly deps: RunImportJobDeps) {}

  async execute(initial: ImportJobRecord): Promise<RunImportJobResult> {
    let job: ImportJobRecord = { ...initial, status: "running", errors: [] };
    let missingFiles = false;

    const commit = (next: ImportJobRecord) => {
      job = { ...next, updatedAt: new Date().toISOString() };
      this.deps.onChange(job);
    };
    const patchSong = (songId: string, patch: (song: ImportSongDraft) => ImportSongDraft) =>
      commit({ ...job, songs: job.songs.map((s) => (s.id === songId ? patch(s) : s)) });
    const setStatus = (songId: string, trackId: string, status: ImportTrackDraft["status"]) =>
      patchSong(songId, (s) => ({
        ...s,
        tracks: s.tracks.map((tr) => (tr.id === trackId ? { ...tr, status } : tr)),
      }));

    commit(job);

    const presentationId = initial.presentationName
      ? await this.deps.resolvePresentationId(initial.presentationName)
      : undefined;

    for (const draft of initial.songs) {
      if (!draft.included) continue;
      const pending = draft.tracks.filter((tr) => tr.included && tr.status !== "done");
      if (pending.length === 0) continue;

      let songId: string;
      try {
        songId = await this.resolveSongId(draft);
        patchSong(draft.id, (s) => ({ ...s, resolvedSongId: songId }));
        if (presentationId && this.deps.linkSongsToPresentation) {
          await this.deps.linkSongsToPresentation(presentationId, [songId]);
        }
      } catch {
        for (const track of pending) setStatus(draft.id, track.id, "error");
        continue;
      }

      for (const track of pending) {
        try {
          const staged = await this.deps.staging.get(job.id, track.id);
          if (!staged) {
            missingFiles = true;
            setStatus(draft.id, track.id, "error");
            continue;
          }
          await this.deps.uploadFile(await this.prepare(job.id, songId, track, staged));
          setStatus(draft.id, track.id, "done");
          await this.deps.staging.delete(job.id, track.id).catch(() => undefined);
        } catch {
          setStatus(draft.id, track.id, "error");
        }
      }
    }

    const failed = job.songs.some(
      (s) => s.included && s.tracks.some((tr) => tr.included && tr.status !== "done")
    );
    commit({ ...job, status: failed ? "partial_error" : "completed" });
    return { job, missingFiles };
  }

  private async resolveSongId(draft: ImportSongDraft): Promise<string> {
    const songs = await this.deps.listSongs();
    if (draft.resolvedSongId && songs.some((s) => s.id === draft.resolvedSongId)) {
      return draft.resolvedSongId;
    }
    const wanted = normalizeSearchText(draft.title);
    const match = songs.find((s) => normalizeSearchText(s.title) === wanted);
    if (match) return match.id;

    // Songs stay standalone in the library (presentationId: ""); links happen via presentation.songs[].
    return (await this.deps.createSong(draft.title, "")).id;
  }

  private async prepare(
    jobId: string,
    songId: string,
    track: ImportTrackDraft,
    staged: Blob
  ): Promise<ImportUpload> {
    const fileId = `${jobId}-${track.id}`;
    if (track.type === "pdf") {
      return {
        songId,
        fileId,
        content: staged,
        fileName: track.fileName,
        type: "pdf",
        label: "PDF",
        replace: "same-name",
      };
    }
    const converted = await this.deps.convertAudio(
      new File([staged], track.fileName, { type: staged.type }),
      track.label as AudioLabel
    );
    return {
      songId,
      fileId,
      content: new Blob([converted.blob], { type: converted.mimeType }),
      fileName: converted.fileName,
      type: "audio",
      label: track.label,
      replace: "slot",
      ...(converted.durationSec ? { durationSec: converted.durationSec } : {}),
    };
  }
}
