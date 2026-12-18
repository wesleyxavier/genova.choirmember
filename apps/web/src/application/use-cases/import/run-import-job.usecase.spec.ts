// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { ImportJobRecord } from "@/domain/entities/import-job";
import { buildImportJob } from "@/domain/services/import-job-builder.service";
import { parseToStandardHierarchy } from "@/domain/services/folder-hierarchy-parser.service";
import type { Song } from "@/domain/entities/choir";
import type { SongFile } from "@/domain/entities/song-file";
import { RunImportJobUseCase, type RunImportJobDeps } from "./run-import-job.usecase";

interface StoredFile {
  content: Uint8Array;
  fileName: string;
  mimeType: string;
}

type ReplaceMode = "slot" | "same-name";

interface FakeSongFileRepository {
  attachFile(
    songId: string,
    file: SongFile,
    mode: ReplaceMode
  ): Promise<{ song: Song; attached: boolean } | null>;
  findById(id: string): Promise<Song | null>;
  deletePermanently(id: string): Promise<void>;
}

interface FakeAttachInput {
  songId: string;
  type: string;
  label: string;
  fileName: string;
  mimeType: string;
  content: Uint8Array;
  voiceId?: string;
  fileId?: string;
  replace?: string;
}

/**
 * In-memory stand-in for the file API. It keeps the rules this use case relies on:
 * a client file id makes a retry idempotent, and a duplicate upload leaves no orphan blob.
 * The real rules are tested in the Rust API.
 */
class FakeFileApi {
  private nextId = 0;

  constructor(
    private readonly blobs: Map<string, StoredFile>,
    private readonly repo: FakeSongFileRepository
  ) {}

  async execute(input: FakeAttachInput): Promise<Song> {
    const key = `key-${this.blobs.size + 1}-${++this.nextId}`;
    this.blobs.set(key, {
      content: input.content,
      fileName: input.fileName,
      mimeType: input.mimeType,
    });
    const result = await this.repo.attachFile(
      input.songId,
      {
        id: input.fileId?.trim() || `generated-${this.nextId}`,
        songId: input.songId,
        type: input.type as SongFile["type"],
        label: input.label as SongFile["label"],
        ...(input.voiceId ? { voiceId: input.voiceId } : {}),
        fileName: input.fileName,
        storageKey: key,
        mimeType: input.mimeType,
        sizeBytes: input.content.byteLength,
        active: true,
        uploadedAt: new Date().toISOString(),
      },
      input.replace === "same-name" ? "same-name" : "slot"
    );
    if (!result || !result.attached) this.blobs.delete(key);
    if (!result) throw new Error(`Song not found: ${input.songId}`);
    return result.song;
  }
}

/** In-memory API: a fake file service over a fake repository. */
function createHarness(initialSongs: Song[] = []) {
  const songs = new Map(initialSongs.map((s) => [s.id, s]));
  const blobs = new Map<string, StoredFile>();
  const repo: FakeSongFileRepository = {
    async attachFile(songId, file, mode) {
      const song = songs.get(songId);
      if (!song) return null;
      if (song.files.some((f) => f.id === file.id)) return { song, attached: false };
      const files = song.files.map((f) =>
        f.type === file.type &&
        f.label === file.label &&
        (mode === "slot" || f.fileName === file.fileName)
          ? { ...f, active: false }
          : f
      );
      const next = { ...song, files: [...files, { ...file, version: 1 }] };
      songs.set(songId, next);
      return { song: next, attached: true };
    },
    async findById(id) {
      return songs.get(id) ?? null;
    },
    async deletePermanently(id) {
      songs.delete(id);
    },
  };
  const attach = new FakeFileApi(blobs, repo);

  const staged = new Map<string, Blob>();
  const failures = new Set<string>();
  const loseResponseFor = new Set<string>();
  const presentations: string[] = [];
  const presentationLinks = new Map<string, string[]>();
  const deps: RunImportJobDeps = {
    staging: {
      async put(jobId, files) {
        for (const [id, blob] of files) staged.set(`${jobId}/${id}`, blob);
      },
      async get(jobId, id) {
        return staged.get(`${jobId}/${id}`) ?? null;
      },
      async delete(jobId, id) {
        staged.delete(`${jobId}/${id}`);
      },
    },
    async listSongs() {
      return [...songs.values()].map(({ id, title }) => ({ id, title }));
    },
    async createSong(title, presentationId) {
      const id = `song-${songs.size + 1}`;
      songs.set(id, makeSong(id, title, presentationId));
      return { id };
    },
    async resolvePresentationId(name) {
      presentations.push(name);
      return `pres:${name}`;
    },
    async linkSongsToPresentation(presentationId, songIds) {
      const current = presentationLinks.get(presentationId) ?? [];
      presentationLinks.set(presentationId, [...new Set([...current, ...songIds])]);
    },
    async uploadFile(input) {
      if (failures.has(input.fileName)) throw new Error("network down");
      await attach.execute({
        ...input,
        mimeType: input.content.type,
        content: new Uint8Array(await input.content.arrayBuffer()),
      });
      if (loseResponseFor.delete(input.fileName)) throw new Error("response lost");
    },
    async convertAudio(file) {
      return { blob: file, fileName: file.name, mimeType: "audio/mpeg" };
    },
    onChange() {},
  };

  async function prepare(paths: string[], presentationName?: string) {
    const tree = parseToStandardHierarchy(
      "Acervo",
      paths.map((path) => {
        const name = path.split("/").pop()!;
        const file = new File([`content of ${name}`], name);
        return { relativePath: path, fileName: name, sizeBytes: file.size, file };
      })
    );
    const built = buildImportJob(tree, {
      jobId: "job-1",
      now: new Date().toISOString(),
      existingSongs: [...songs.values()],
      presentationName,
    });
    await deps.staging.put(built.job.id, built.files);
    return built.job;
  }

  const run = (job: ImportJobRecord) => new RunImportJobUseCase(deps).execute(job);
  const activeLabels = (title: string) =>
    [...songs.values()]
      .find((s) => s.title === title)!
      .files.filter((f) => f.active)
      .map((f) => f.label)
      .sort();

  return {
    songs,
    blobs,
    staged,
    failures,
    loseResponseFor,
    presentations,
    presentationLinks,
    prepare,
    run,
    activeLabels,
  };
}

function makeSong(id: string, title: string, presentationId = ""): Song {
  const now = new Date().toISOString();
  return {
    id,
    choirId: "choir-1",
    presentationId,
    title,
    note: null,
    published: true,
    createdAt: now,
    updatedAt: now,
    files: [],
  };
}

function songWithFiles(): Song {
  const file = (id: string, type: "pdf" | "audio", label: "PDF" | "Soprano" | "Alto") => ({
    id,
    songId: "existing",
    type,
    label,
    fileName: `${id}.bin`,
    storageKey: id,
    mimeType: "application/octet-stream",
    sizeBytes: 1,
    active: true,
    uploadedAt: new Date().toISOString(),
    version: 1,
  });
  return {
    ...makeSong("existing", "Aleluia"),
    files: [file("pdf", "pdf", "PDF"), file("sop", "audio", "Soprano"), file("alto", "audio", "Alto")],
  };
}

describe("RunImportJobUseCase", () => {
  it("creates a new song with the files of the folder", async () => {
    const h = createHarness();
    const job = await h.prepare(["Acervo/Aleluia/Aleluia - Soprano.mp3", "Acervo/Aleluia/Aleluia - Tenor.mp3"]);
    const result = await h.run(job);

    expect(result.job.status).toBe("completed");
    expect(h.songs.size).toBe(1);
    expect(h.activeLabels("Aleluia")).toEqual(["Soprano", "Tenor"]);
    expect(h.blobs.size).toBe(2);
    expect(h.staged.size).toBe(0);
  });

  it("adds to an existing song without touching its other files", async () => {
    const h = createHarness([songWithFiles()]);
    const job = await h.prepare(["Acervo/Aleluia/Aleluia - Tenor.mp3"]);
    expect(job.songs[0].targetSongId).toBe("existing");

    await h.run(job);

    expect(h.songs.size).toBe(1);
    expect(h.activeLabels("Aleluia")).toEqual(["Alto", "PDF", "Soprano", "Tenor"]);
  });

  it("replaces only the file of the same voice", async () => {
    const h = createHarness([songWithFiles()]);
    await h.run(await h.prepare(["Acervo/Aleluia/Aleluia - Soprano.mp3"]));

    const files = h.songs.get("existing")!.files;
    expect(files).toHaveLength(4);
    expect(files.find((f) => f.id === "sop")!.active).toBe(false);
    expect(h.activeLabels("Aleluia")).toEqual(["Alto", "PDF", "Soprano"]);
  });

  it("marks only the failed file as error and keeps its content staged", async () => {
    const h = createHarness();
    const job = await h.prepare([
      "Acervo/Aleluia/Aleluia - Soprano.mp3",
      "Acervo/Aleluia/Aleluia - Contralto.mp3",
      "Acervo/Aleluia/Aleluia - Tenor.mp3",
    ]);
    h.failures.add("Aleluia - Tenor.mp3");

    const result = await h.run(job);

    expect(result.job.status).toBe("partial_error");
    const statuses = Object.fromEntries(
      result.job.songs[0].tracks.map((tr) => [tr.fileName, tr.status])
    );
    expect(statuses).toEqual({
      "Aleluia - Soprano.mp3": "done",
      "Aleluia - Contralto.mp3": "done",
      "Aleluia - Tenor.mp3": "error",
    });
    expect(h.staged.size).toBe(1);
  });

  it("retries only what failed and does not duplicate anything", async () => {
    const h = createHarness();
    const job = await h.prepare([
      "Acervo/Aleluia/Aleluia - Soprano.mp3",
      "Acervo/Aleluia/Aleluia - Contralto.mp3",
      "Acervo/Aleluia/Aleluia - Tenor.mp3",
    ]);
    h.failures.add("Aleluia - Tenor.mp3");
    const first = await h.run(job);
    h.failures.clear();

    const second = await h.run(first.job);

    expect(second.job.status).toBe("completed");
    expect(h.songs.size).toBe(1);
    expect([...h.songs.values()][0].files).toHaveLength(3);
    expect(h.blobs.size).toBe(3);
  });

  it("does not duplicate a file that reached the server but whose response was lost", async () => {
    const h = createHarness();
    const job = await h.prepare(["Acervo/Aleluia/Aleluia - Tenor.mp3"]);
    h.loseResponseFor.add("Aleluia - Tenor.mp3");
    const first = await h.run(job);
    expect(first.job.status).toBe("partial_error");

    const second = await h.run(first.job);

    expect(second.job.status).toBe("completed");
    expect([...h.songs.values()][0].files).toHaveLength(1);
    expect(h.blobs.size).toBe(1);
  });

  it("reports missing files instead of marking them done", async () => {
    const h = createHarness();
    const job = await h.prepare(["Acervo/Aleluia/Aleluia - Tenor.mp3"]);
    h.staged.clear();

    const result = await h.run(job);

    expect(result.missingFiles).toBe(true);
    expect(result.job.status).toBe("partial_error");
  });

  it("skips excluded songs and excluded files", async () => {
    const h = createHarness();
    const job = await h.prepare(["Acervo/Aleluia/Aleluia - Soprano.mp3", "Acervo/Hosana/Hosana - Tenor.mp3"]);
    const result = await h.run({
      ...job,
      songs: job.songs.map((s) => (s.title === "Hosana" ? { ...s, included: false } : s)),
    });

    expect(result.job.status).toBe("completed");
    expect(h.songs.size).toBe(1);
  });

  it("creates standalone songs in library and links them in presentation.songs without locking presentationId", async () => {
    const h = createHarness();
    await h.run(await h.prepare(["Acervo/Aleluia/Aleluia - Soprano.mp3"], "Natal"));

    expect(h.presentations).toEqual(["Natal"]);
    const savedSong = [...h.songs.values()][0];
    expect(savedSong.presentationId).toBe("");
    expect(h.presentationLinks.get("pres:Natal")).toEqual([savedSong.id]);
  });
});

describe("buildImportJob", () => {
  it("attaches a general sheet to every song and lyrics only to the song they name", () => {
    const pdf = (name: string) => ({
      id: name,
      fileName: name,
      originalPath: name,
      sizeBytes: 1,
      file: new File(["x"], name),
    });
    const { job, files } = buildImportJob(
      {
        mode: "theme",
        rootFolderName: "Natal",
        lyricsPdfs: [pdf("Aleluia.pdf")],
        sheetPdfs: [pdf("Caderno.pdf")],
        songs: [
          { id: "a", folderName: "aleluia", title: "Aleluia", tracks: [] },
          { id: "h", folderName: "hosana", title: "Hosana", tracks: [] },
        ],
      },
      { jobId: "job-1", now: new Date().toISOString(), existingSongs: [] }
    );

    expect(job.songs[0].tracks.map((t) => t.fileName)).toEqual(["Aleluia.pdf", "Caderno.pdf"]);
    expect(job.songs[1].tracks.map((t) => t.fileName)).toEqual(["Caderno.pdf"]);
    expect(files.size).toBe(3);
  });
});
