import { describe, expect, it, vi } from "vitest";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import type {
  IFileStore,
  StoredFile,
} from "../../../domain/interfaces/file-store.interface";
import type {
  ISongFileRepository,
  NewSongFile,
  SongFileReplaceMode,
} from "../../../domain/interfaces/song-file-repository.interface";
import { AttachSongFileUseCase } from "./attach-song-file.usecase";
import { GetSongFileUseCase } from "./get-song-file.usecase";
import { PurgeSongUseCase } from "./purge-song.usecase";

class InMemoryFileStore implements IFileStore {
  readonly files = new Map<string, StoredFile>();
  private counter = 0;

  async put(input: StoredFile) {
    const key = `mem-${++this.counter}`;
    this.files.set(key, { ...input });
    return { key, size: input.content.byteLength };
  }
  async get(key: string) {
    return this.files.get(key) ?? null;
  }
  async open(key: string) {
    const file = this.files.get(key);
    if (!file) return null;
    return {
      fileName: file.fileName,
      mimeType: file.mimeType,
      size: file.content.byteLength,
      stream: () => new Blob([new Uint8Array(file.content)]).stream() as ReadableStream<Uint8Array>,
    };
  }
  async delete(key: string) {
    this.files.delete(key);
  }
}

class InMemorySongs implements ISongFileRepository {
  song: Song | null;

  constructor(files: Array<Pick<NewSongFile, "type" | "label">> = []) {
    this.song = {
      id: "song-1",
      choirId: "default",
      presentationId: "",
      title: "Hino X",
      note: null,
      published: true,
      createdAt: "",
      updatedAt: "",
      files: files.map((file, index) => ({
        ...file,
        id: `old-${index}`,
        songId: "song-1",
        fileName: `${file.label}.bin`,
        storageKey: `old-key-${index}`,
        mimeType: "audio/ogg",
        sizeBytes: 1,
        active: true,
        uploadedAt: "",
      })),
    };
  }

  async attachFile(songId: string, file: NewSongFile, mode: SongFileReplaceMode) {
    if (!this.song || this.song.id !== songId) return null;
    if (this.song.files.some((f) => f.id === file.id)) {
      return { song: this.song, attached: false };
    }
    this.song = {
      ...this.song,
      files: [
        ...this.song.files.map((f) =>
          f.type === file.type &&
          f.label === file.label &&
          (mode === "slot" || f.fileName === file.fileName)
            ? { ...f, active: false }
            : f
        ),
        file,
      ],
    };
    return { song: this.song, attached: true };
  }
  async findById(id: string) {
    return this.song?.id === id ? this.song : null;
  }
  async deletePermanently() {
    this.song = null;
  }
}

const bytes = new TextEncoder().encode("content");
const tenor = {
  songId: "song-1",
  type: "audio",
  label: "Tenor",
  fileName: "tenor.opus",
  mimeType: "audio/ogg",
  content: bytes,
};

describe("AttachSongFileUseCase", () => {
  it("does not call the song repository when the store throws (UC-01 3a)", async () => {
    const store: IFileStore = {
      put: vi.fn().mockRejectedValue(new Error("disk full")),
      get: vi.fn(),
      open: vi.fn(),
      delete: vi.fn(),
    };
    const songs = {
      attachFile: vi.fn(),
      findById: vi.fn(),
      deletePermanently: vi.fn(),
    };

    await expect(
      new AttachSongFileUseCase(store, songs).execute(tenor)
    ).rejects.toThrow("disk full");
    expect(songs.attachFile).not.toHaveBeenCalled();
    expect(songs.findById).not.toHaveBeenCalled();
  });

  it("deletes the new file when the repository throws (UC-01 3b)", async () => {
    const store = new InMemoryFileStore();
    const deleteSpy = vi.spyOn(store, "delete");
    const songs = {
      attachFile: vi.fn().mockRejectedValue(new Error("link failed")),
      findById: vi.fn(),
      deletePermanently: vi.fn(),
    };

    await expect(
      new AttachSongFileUseCase(store, songs).execute(tenor)
    ).rejects.toThrow("link failed");
    expect(deleteSpy).toHaveBeenCalledWith("mem-1");
    expect(store.files.size).toBe(0);
  });

  it("deletes the new file when the song does not exist", async () => {
    const store = new InMemoryFileStore();
    await expect(
      new AttachSongFileUseCase(store, new InMemorySongs()).execute({
        ...tenor,
        songId: "missing",
      })
    ).rejects.toThrow("Song not found");
    expect(store.files.size).toBe(0);
  });

  it("keeps PDF, Soprano and Alto active when a Tenor is attached (UC-02)", async () => {
    const songs = new InMemorySongs([
      { type: "pdf", label: "PDF" },
      { type: "audio", label: "Soprano" },
      { type: "audio", label: "Alto" },
    ]);
    const song = await new AttachSongFileUseCase(
      new InMemoryFileStore(),
      songs
    ).execute(tenor);

    expect(
      song.files.filter((f) => f.active).map((f) => f.label).sort()
    ).toEqual(["Alto", "PDF", "Soprano", "Tenor"]);
  });

  it("preserves Other label for both audio and pdf attachments", async () => {
    const songs = new InMemorySongs([]);
    const useCase = new AttachSongFileUseCase(new InMemoryFileStore(), songs);

    await useCase.execute({
      songId: "song-1",
      type: "pdf",
      label: "Other",
      replace: "same-name",
      fileName: "anexo.pdf",
      mimeType: "application/pdf",
      content: bytes,
    });
    const finalSong = await useCase.execute({
      songId: "song-1",
      type: "audio",
      label: "Other",
      replace: "same-name",
      fileName: "guia.mp3",
      mimeType: "audio/mpeg",
      content: bytes,
    });

    const active = finalSong.files.filter((f) => f.active);
    expect(active).toHaveLength(2);
    expect(active.map((f) => `${f.type}:${f.label}`).sort()).toEqual([
      "audio:Other",
      "pdf:Other",
    ]);
  });

  it("deactivates only the previous Tenor when a Tenor is attached (UC-02)", async () => {
    const songs = new InMemorySongs([
      { type: "audio", label: "Soprano" },
      { type: "audio", label: "Tenor" },
    ]);
    const song = await new AttachSongFileUseCase(
      new InMemoryFileStore(),
      songs
    ).execute(tenor);

    expect(song.files.map((f) => [f.label, f.active])).toEqual([
      ["Soprano", true],
      ["Tenor", false],
      ["Tenor", true],
    ]);
  });

  it("does not duplicate a file retried with the same id", async () => {
    const store = new InMemoryFileStore();
    const useCase = new AttachSongFileUseCase(store, new InMemorySongs());
    await useCase.execute({ ...tenor, fileId: "job-1:track-1" });
    const song = await useCase.execute({ ...tenor, fileId: "job-1:track-1" });

    expect(song.files).toHaveLength(1);
    expect(store.files.size).toBe(1);
  });

  it.each([
    ["unknown type", { type: "exe" }],
    ["empty content", { content: new Uint8Array() }],
    ["PDF above 10 MB", { type: "pdf", content: new Uint8Array(10 * 1024 * 1024 + 1) }],
    ["empty label", { label: "  " }],
    ["unknown replace mode", { replace: "all" }],
  ])("rejects %s before storing anything", async (_name, patch) => {
    const store = new InMemoryFileStore();
    await expect(
      new AttachSongFileUseCase(store, new InMemorySongs()).execute({
        ...tenor,
        ...patch,
      })
    ).rejects.toMatchObject({ name: "InvalidSongFileError" });
    expect(store.files.size).toBe(0);
  });

  it("never stores a non-media content type for audio", async () => {
    const store = new InMemoryFileStore();
    await new AttachSongFileUseCase(store, new InMemorySongs()).execute({
      ...tenor,
      mimeType: "text/html",
    });
    expect(store.files.get("mem-1")?.mimeType).toBe("audio/mpeg");
  });
});

describe("GetSongFileUseCase", () => {
  async function setup(song: Partial<Song> | null, presentations: Presentation[] = []) {
    const store = new InMemoryFileStore();
    const { key } = await store.put({
      content: bytes,
      fileName: "a.pdf",
      mimeType: "application/pdf",
    });
    const open = vi.spyOn(store, "open");
    const found = song
      ? ({ ...new InMemorySongs().song!, status: "ativa", ...song } as Song)
      : null;
    const useCase = new GetSongFileUseCase(store, {
      findSongByActiveFileKey: async () => found,
      listPresentations: async () => presentations,
    });
    return { key, open, useCase };
  }
  const presentation: Presentation = {
    id: "p1",
    choirId: "default",
    name: "Culto",
    status: "preparacao",
    order: 1,
    driveUrl: null,
    published: false,
    songs: [{ songId: "song-1", order: 1 }],
  };

  it("gives the conductor any stored file and rejects an unknown key", async () => {
    const { key, useCase } = await setup(null);
    expect((await useCase.execute(key, "conductor")).size).toBe(bytes.byteLength);
    await expect(useCase.execute("nope", "conductor")).rejects.toMatchObject({
      name: "StoredFileNotFoundError",
    });
  });

  it("gives the chorister an active file of an active song", async () => {
    const { key, useCase } = await setup({});
    expect((await useCase.execute(key, "chorister")).fileName).toBe("a.pdf");
  });

  it.each<[string, Partial<Song> | null, Presentation[]]>([
    ["no active file references the key", null, []],
    ["the song is unpublished", { published: false }, []],
    ["the song is in the trash", { deleteAt: "2027-01-01T00:00:00.000Z" }, []],
    ["the song is only in an unpublished presentation", {}, [presentation]],
  ])("denies the chorister when %s, without touching the store", async (_name, song, list) => {
    const { key, open, useCase } = await setup(song, list);
    await expect(useCase.execute(key, "chorister")).rejects.toMatchObject({
      name: "SongFileAccessDeniedError",
    });
    expect(open).not.toHaveBeenCalled();
  });
});

describe("PurgeSongUseCase", () => {
  it("deletes active and inactive files before the song (UC-04)", async () => {
    const order: string[] = [];
    const songs = new InMemorySongs([
      { type: "audio", label: "Tenor" },
      { type: "audio", label: "Tenor" },
    ]);
    songs.song!.files[0].active = false;
    vi.spyOn(songs, "deletePermanently").mockImplementation(async () => {
      order.push("song");
    });
    const store: IFileStore = {
      put: vi.fn(),
      get: vi.fn(),
      open: vi.fn(),
      delete: vi.fn(async (key: string) => {
        order.push(key);
      }),
    };

    await new PurgeSongUseCase(store, songs).execute("song-1");
    expect(order).toEqual(["old-key-0", "old-key-1", "song"]);
  });

  it("does not call deletePermanently when the store throws (UC-04 2a)", async () => {
    const songs = new InMemorySongs([{ type: "pdf", label: "PDF" }]);
    const deleteSong = vi.spyOn(songs, "deletePermanently");
    const store: IFileStore = {
      put: vi.fn(),
      get: vi.fn(),
      open: vi.fn(),
      delete: vi.fn().mockRejectedValue(new Error("storage down")),
    };

    await expect(
      new PurgeSongUseCase(store, songs).execute("song-1")
    ).rejects.toThrow("storage down");
    expect(deleteSong).not.toHaveBeenCalled();
  });
});
