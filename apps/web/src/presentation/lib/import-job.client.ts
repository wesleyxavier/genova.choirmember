
import { readLatest } from "@/application/swr/combine-swr";
import { presentationRepository, songRepository } from "@/di/container";
import {
  RunImportJobUseCase,
  type RunImportJobResult,
} from "@/application/use-cases/import/run-import-job.usecase";
import type { ImportJobRecord } from "@/domain/entities/import-job";
import { buildImportJob } from "@/domain/services/import-job-builder.service";
import type { StandardHierarchyTree } from "@/domain/services/folder-hierarchy-parser.service";
import { normalizeSearchText } from "@/domain/services/song.service";
import { IndexedDbImportStaging } from "@/infrastructure/db/indexeddb-import-staging";
import {
  saveImportJob,
  savePresentationApi,
  saveSongApi,
  uploadSongFileApi,
} from "./api-client";
import { convertAudioToM4aInBrowser } from "./audio-m4a.client";

const staging = new IndexedDbImportStaging();

/** Keeps the files of the tree in the browser and records the job. Returns the job id. */
export async function createLocalImportJob(
  tree: StandardHierarchyTree,
  options: { status: ImportJobRecord["status"]; presentationName?: string }
): Promise<string> {
  const songs = await readLatest(songRepository.list());
  const { job, files } = buildImportJob(tree, {
    jobId: `job-${crypto.randomUUID()}`,
    now: new Date().toISOString(),
    existingSongs: songs,
    presentationName: options.presentationName,
  });
  await staging.put(job.id, files);
  saveImportJob({ ...job, status: options.status });
  return job.id;
}

async function resolvePresentationId(name: string): Promise<string> {
  const presentations = await readLatest(presentationRepository.list());
  const wanted = normalizeSearchText(name);
  const existing = presentations.find((p) => normalizeSearchText(p.name) === wanted);
  if (existing) return existing.id;
  return (await savePresentationApi({ name })).id;
}

export function runImportJob(
  job: ImportJobRecord,
  onChange: (job: ImportJobRecord) => void
): Promise<RunImportJobResult> {
  return new RunImportJobUseCase({
    staging,
    listSongs: () => readLatest(songRepository.list()),
    createSong: (title) =>
      saveSongApi({ title, presentationId: "", published: true, status: "ativa" }),
    resolvePresentationId,
    linkSongsToPresentation: async (presentationId, songIds) => {
      const presentations = await readLatest(presentationRepository.list());
      const target = presentations.find((p) => p.id === presentationId);
      if (!target) return;
      const existingRefs = [...(target.songs ?? [])];
      const existingIds = new Set(existingRefs.map((r) => r.songId));
      let nextOrder = existingRefs.length + 1;
      let changed = false;
      for (const songId of songIds) {
        if (!existingIds.has(songId)) {
          existingRefs.push({ songId, order: nextOrder++ });
          existingIds.add(songId);
          changed = true;
        }
      }
      if (changed) {
        await savePresentationApi({ id: target.id, name: target.name, songs: existingRefs });
      }
    },
    uploadFile: async (input) => {
      await uploadSongFileApi(input);
    },
    convertAudio: (file, label) => convertAudioToM4aInBrowser(file, label),
    onChange: (next) => {
      saveImportJob(next);
      onChange(next);
    },
  }).execute(job);
}
