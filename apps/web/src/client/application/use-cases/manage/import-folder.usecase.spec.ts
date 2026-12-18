import { describe, expect, it, vi } from "vitest";
import type { Choir, Presentation, Song } from "@/shared/domain/entities/choir";
import { ValidationError } from "@/shared/domain/errors/domain.error";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import type { IFileStorage } from "@/shared/domain/interfaces/ifile.storage";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import type { StandardHierarchyTree } from "@/shared/domain/services/folder-hierarchy-parser.service";
import {
  ImportFolderUseCase,
  STANDALONE_PRESENTATION_NAME,
} from "./import-folder.usecase";

function createMocks(existingPresentations: Presentation[] = []) {
  const choir: Choir = {
    id: "choir-1",
    slug: "ipb-alvorada",
    name: "Coral IPB Alvorada",
    church: "IPB Jardim Alvorada",
    conductorNote: null,
  };

  const savedPresentations: Presentation[] = [...existingPresentations];
  const savedSongs: Song[] = [];
  const uploaded: Array<{ key: string; size: number }> = [];

  const choirRepo: IChoirRepository = {
    findBySlug: vi.fn(async (slug) => (slug === choir.slug ? choir : null)),
    save: vi.fn(async () => {}),
    updateConductorNote: vi.fn(async () => {}),
  };

  const presentationRepo: IPresentationRepository = {
    listByChoir: vi.fn(async () => savedPresentations),
    findById: vi.fn(
      async (id) => savedPresentations.find((p) => p.id === id) ?? null
    ),
    save: vi.fn(async (presentation) => {
      savedPresentations.push(presentation);
    }),
    delete: vi.fn(async () => {}),
  };

  const songRepo: ISongRepository = {
    listByChoir: vi.fn(async () => savedSongs),
    listByPresentation: vi.fn(async () => savedSongs),
    findById: vi.fn(async (id) => savedSongs.find((s) => s.id === id) ?? null),
    save: vi.fn(async (song) => {
      savedSongs.push(song);
    }),
    deletePermanently: vi.fn(async () => {}),
  };

  const storage: IFileStorage = {
    put: vi.fn(async (storageKey, blob) => {
      uploaded.push({ key: storageKey, size: blob.size });
    }),
    get: vi.fn(async () => null),
    delete: vi.fn(async () => {}),
  };

  return {
    choir,
    savedPresentations,
    savedSongs,
    uploaded,
    choirRepo,
    presentationRepo,
    songRepo,
    storage,
    useCase: new ImportFolderUseCase(
      choirRepo,
      presentationRepo,
      songRepo,
      storage
    ),
  };
}

describe("ImportFolderUseCase", () => {
  it("creates theme presentation and uploads standardized theme paths", async () => {
    const mocks = createMocks();
    const lyricsFile = new File(["lyrics"], "Meu ser louva ao Senhor.pdf", {
      type: "application/pdf",
    });
    const sheetFile = new File(["sheet"], "partitura-natal.pdf", {
      type: "application/pdf",
    });
    const trackFile = new File(["audio"], "01 - Meu Ser Louva ao Senhor - baritono.mp3", {
      type: "audio/mpeg",
    });

    const tree: StandardHierarchyTree = {
      mode: "theme",
      rootFolderName: "Um Natal Pra Recordar",
      lyricsPdfs: [
        {
          id: "l1",
          fileName: "Meu ser louva ao Senhor.pdf",
          originalPath: "LETRAS/Meu ser louva ao Senhor.pdf",
          sizeBytes: lyricsFile.size,
          file: lyricsFile,
        },
      ],
      sheetPdfs: [
        {
          id: "p1",
          fileName: "partitura-natal.pdf",
          originalPath: "partitura-natal.pdf",
          sizeBytes: sheetFile.size,
          file: sheetFile,
        },
      ],
      songs: [
        {
          id: "s1",
          folderName: "meu_ser_louva_ao_senhor",
          title: "Meu Ser Louva ao Senhor",
          tracks: [
            {
              id: "t1",
              label: "Bass",
              originalFileName: "01 - Meu Ser Louva ao Senhor - baritono.mp3",
              standardizedFileName: "bass_meu_ser_louva_ao_senhor.mp3",
              originalPath: "Baritono/01 - Meu Ser Louva ao Senhor - baritono.mp3",
              sizeBytes: trackFile.size,
              mimeType: "audio/mpeg",
              file: trackFile,
            },
          ],
        },
      ],
    };

    const result = await mocks.useCase.execute({
      choirSlug: "ipb-alvorada",
      tree,
    });

    expect(result.presentation.name).toBe("Um Natal Pra Recordar");
    expect(result.uploadedCount).toBe(3);
    expect(mocks.uploaded.map((u) => u.key)).toEqual([
      "Um Natal Pra Recordar/Letras/Meu ser louva ao Senhor.pdf",
      "Um Natal Pra Recordar/Partituras/partitura-natal.pdf",
      "Um Natal Pra Recordar/meu_ser_louva_ao_senhor/bass_meu_ser_louva_ao_senhor.mp3",
    ]);

    expect(result.songs).toHaveLength(1);
    expect(result.songs[0].presentationId).toBe(result.presentation.id);
    expect(result.songs[0].files).toHaveLength(3);
  });

  it("reuses Acervo Geral presentation in standalone mode and omits root folder in storage keys", async () => {
    const existingAcervo: Presentation = {
      id: "pres-acervo",
      choirId: "choir-1",
      name: STANDALONE_PRESENTATION_NAME,
      status: "current",
      order: 0,
      driveUrl: null,
    };
    const mocks = createMocks([existingAcervo]);
    const trackFile = new File(["video"], "Aquarela - Baixos.mp4", {
      type: "audio/mp4",
    });

    const tree: StandardHierarchyTree = {
      mode: "standalone",
      rootFolderName: "2026",
      lyricsPdfs: [],
      sheetPdfs: [],
      songs: [
        {
          id: "s1",
          folderName: "aquarela_do_brasil",
          title: "AQUARELA DO BRASIL",
          tracks: [
            {
              id: "t1",
              label: "Bass",
              originalFileName: "Aquarela - Baixos.mp4",
              standardizedFileName: "bass_aquarela_do_brasil.mp4",
              originalPath: "AQUARELA DO BRASIL/Aquarela - Baixos.mp4",
              sizeBytes: trackFile.size,
              mimeType: "audio/mp4",
              file: trackFile,
            },
          ],
        },
      ],
    };

    const result = await mocks.useCase.execute({
      choirSlug: "ipb-alvorada",
      tree,
    });

    expect(result.presentation.id).toBe("pres-acervo");
    expect(mocks.presentationRepo.save).not.toHaveBeenCalled();
    expect(mocks.uploaded.map((u) => u.key)).toEqual([
      "aquarela_do_brasil/bass_aquarela_do_brasil.mp4",
    ]);
  });

  it("throws ValidationError when theme mode has no PDFs", async () => {
    const mocks = createMocks();
    const invalidTree: StandardHierarchyTree = {
      mode: "theme",
      rootFolderName: "Natal 2026",
      lyricsPdfs: [],
      sheetPdfs: [],
      songs: [],
    };

    await expect(
      mocks.useCase.execute({ choirSlug: "ipb-alvorada", tree: invalidTree })
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
