import { describe, expect, it } from "vitest";
import type { Song } from "../entities/choir";
import {
  hasMissingStandalonePdfs,
  parseToStandardHierarchy,
  validateStandardHierarchy,
  type StandardHierarchyTree,
} from "./folder-hierarchy-parser.service";

describe("folder-hierarchy-parser.service", () => {
  it("parses Presbiteriana Jardim Alvorada Maringá voice-organized cantata structure", () => {
    const tree = parseToStandardHierarchy("Um Natal Pra Recordar", [
      {
        relativePath:
          "Baritono - Um Natal Pra Recordar/01 - Meu Ser Louva ao Senhor - baritono.mp3",
        sizeBytes: 2048,
      },
      {
        relativePath:
          "Soprano - Um Natal Pra Recordar/01 - Meu Ser Louva ao Senhor - soprano.mp3",
        sizeBytes: 2048,
      },
      {
        relativePath:
          "Playback - Um Natal Pra Recordar/01 - Meu Ser Louva ao Senhor - playback.mp3",
        sizeBytes: 2048,
      },
      {
        relativePath: "LETRAS/Meu ser louva ao Senhor.pdf",
        sizeBytes: 1024,
      },
      {
        relativePath: "partitura-um-natal-pra-recordar.pdf",
        sizeBytes: 4096,
      },
    ]);

    expect(tree.mode).toBe("theme");
    expect(tree.rootFolderName).toBe("Um Natal Pra Recordar");
    expect(tree.lyricsPdfs).toHaveLength(1);
    expect(tree.lyricsPdfs[0].fileName).toBe("Meu ser louva ao Senhor.pdf");
    expect(tree.sheetPdfs).toHaveLength(1);
    expect(tree.sheetPdfs[0].fileName).toBe("partitura-um-natal-pra-recordar.pdf");

    expect(tree.songs).toHaveLength(1);
    const song = tree.songs[0];
    expect(song.title).toBe("Meu Ser Louva ao Senhor");
    expect(song.folderName).toBe("meu_ser_louva_ao_senhor");
    expect(song.tracks.map((t) => [t.label, t.standardizedFileName])).toEqual([
      ["Bass", "bass_meu_ser_louva_ao_senhor.mp3"],
      ["Soprano", "soprano_meu_ser_louva_ao_senhor.mp3"],
      ["Instrumental", "instrumental_meu_ser_louva_ao_senhor.mp3"],
    ]);
  });

  it("parses Luzamor 2026 song-organized and theme-grouped structures", () => {
    const tree = parseToStandardHierarchy("2026", [
      {
        relativePath: "2026/AQUARELA DO BRASIL/Aquarela - Baixos.mp4",
        sizeBytes: 5000,
      },
      {
        relativePath: "2026/NOVELAS/ESPERANÇA/Esperança - Soprano.mp3",
        sizeBytes: 3000,
      },
      {
        relativePath: "2026/NATAL 2026/Festival of Carols - BAIXO.mp4",
        sizeBytes: 4000,
      },
      {
        relativePath: "2026/NATAL 2026/Noite Feliz - SOPRANO.mp3",
        sizeBytes: 3500,
      },
    ]);

    expect(tree.mode).toBe("standalone");
    expect(tree.rootFolderName).toBe("2026");
    expect(tree.lyricsPdfs).toHaveLength(0);
    expect(tree.sheetPdfs).toHaveLength(0);
    expect(tree.songs).toHaveLength(4);

    const aquarela = tree.songs.find((s) => s.folderName === "aquarela_do_brasil");
    expect(aquarela?.title).toBe("AQUARELA DO BRASIL");
    expect(aquarela?.tracks[0].label).toBe("Bass");
    expect(aquarela?.tracks[0].standardizedFileName).toBe("bass_aquarela_do_brasil.mp4");

    const esperanca = tree.songs.find((s) => s.folderName === "esperanca");
    expect(esperanca?.title).toBe("ESPERANÇA");
    expect(esperanca?.tracks[0].label).toBe("Soprano");
    expect(esperanca?.tracks[0].standardizedFileName).toBe("soprano_esperanca.mp3");

    const festival = tree.songs.find((s) => s.folderName === "festival_of_carols");
    expect(festival?.title).toBe("Festival of Carols");
    expect(festival?.tracks[0].label).toBe("Bass");
    expect(festival?.tracks[0].standardizedFileName).toBe("bass_festival_of_carols.mp4");
  });

  it("validates theme PDFs requirement and forbids nested or invalid folder names", () => {
    const missingPdfsTree: StandardHierarchyTree = {
      mode: "theme",
      rootFolderName: "Natal 2026",
      lyricsPdfs: [],
      sheetPdfs: [],
      songs: [
        {
          id: "s1",
          folderName: "noite_feliz",
          title: "Noite Feliz",
          tracks: [],
        },
      ],
    };

    const missingPdfResult = validateStandardHierarchy(missingPdfsTree);
    expect(missingPdfResult.valid).toBe(false);
    expect(missingPdfResult.errors).toContain(
      "Theme mode requires at least one lyrics or sheet PDF."
    );

    const nestedFolderTree: StandardHierarchyTree = {
      mode: "standalone",
      rootFolderName: "2026/Natal",
      lyricsPdfs: [],
      sheetPdfs: [],
      songs: [
        {
          id: "s1",
          folderName: "sub/noite_feliz",
          title: "Noite Feliz",
          tracks: [],
        },
      ],
    };

    const nestedResult = validateStandardHierarchy(nestedFolderTree);
    expect(nestedResult.valid).toBe(false);
    expect(nestedResult.errors).toHaveLength(2);

    const validThemeTree: StandardHierarchyTree = {
      ...missingPdfsTree,
      sheetPdfs: [
        {
          id: "p1",
          fileName: "partitura.pdf",
          originalPath: "partitura.pdf",
          sizeBytes: 1024,
        },
      ],
    };
    expect(validateStandardHierarchy(validThemeTree)).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("detects songs with missing active standalone PDFs", () => {
    const baseSong: Song = {
      id: "song-1",
      choirId: "choir-1",
      presentationId: "pres-1",
      title: "Aquarela do Brasil",
      note: null,
      published: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      files: [],
    };

    expect(hasMissingStandalonePdfs(baseSong)).toBe(true);

    expect(
      hasMissingStandalonePdfs({
        ...baseSong,
        files: [
          {
            id: "f1",
            songId: "song-1",
            type: "pdf",
            label: "PDF",
            fileName: "aquarela.pdf",
            storageKey: "aquarela_do_brasil/aquarela.pdf",
            mimeType: "application/pdf",
            sizeBytes: 1000,
            active: false,
            uploadedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      })
    ).toBe(true);

    expect(
      hasMissingStandalonePdfs({
        ...baseSong,
        files: [
          {
            id: "f2",
            songId: "song-1",
            type: "pdf",
            label: "PDF",
            fileName: "aquarela.pdf",
            storageKey: "aquarela_do_brasil/aquarela.pdf",
            mimeType: "application/pdf",
            sizeBytes: 1000,
            active: true,
            uploadedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      })
    ).toBe(false);
  });
});
