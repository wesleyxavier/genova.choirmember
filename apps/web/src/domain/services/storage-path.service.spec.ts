import { describe, expect, it } from "vitest";
import {
  buildHumanStorageKey,
  classifySongUploadFile,
  detectVoiceLabelFromPath,
  sanitizeFolderName,
  toSnakeFolderName,
} from "./storage-path.service";

describe("storage-path.service", () => {
  it("converts names to snake_case folder names without accents", () => {
    expect(toSnakeFolderName("  Cantata de Páscoa 2026!  ")).toBe("cantata_de_pascoa_2026");
    expect(toSnakeFolderName("Grandioso És Tu")).toBe("grandioso_es_tu");
  });

  it("uses explicit presentationFolder and defaults song folder to snake_case", () => {
    const key = buildHumanStorageKey({
      presentationFolder: "Cantata de Páscoa 2026",
      songTitle: "Grandioso És Tu",
      label: "Soprano",
      fileName: "Grandioso Soprano.mp3",
    });

    expect(key).toBe("Cantata de Páscoa 2026/grandioso_es_tu/Soprano - Grandioso Soprano.mp3");
  });

  it("falls back to snake_case presentationName and explicit songFolder", () => {
    const key = buildHumanStorageKey({
      presentationFolder: "   ",
      presentationName: "Culto de Ação de Graças",
      songFolder: "Hino Principal",
      songTitle: "Castelo Forte",
      label: "PDF",
      fileName: "partitura.pdf",
    });

    expect(key).toBe("culto_de_acao_de_gracas/Hino Principal/PDF - partitura.pdf");
  });

  it("builds storage keys without presentationFolder when omitted", () => {
    const key = buildHumanStorageKey({
      songTitle: "Castelo Forte",
      label: "PDF",
      fileName: "partitura.pdf",
    });

    expect(key).toBe("castelo_forte/PDF - partitura.pdf");
  });

  it("sanitizes invalid filesystem characters from folder names", () => {
    expect(sanitizeFolderName('  Culto: "Especial" / 2026*?  ')).toBe("Culto Especial  2026");
  });

  it("detects voice labels and PDF from path or filename", () => {
    expect(detectVoiceLabelFromPath("Pasta/Música/partitura_final.PDF")).toEqual({
      type: "pdf",
      label: "PDF",
    });
    expect(detectVoiceLabelFromPath("01 - Soprano.mp3")).toEqual({
      type: "audio",
      label: "Soprano",
    });
    expect(detectVoiceLabelFromPath("02 Contralto.m4a")).toEqual({
      type: "audio",
      label: "Alto",
    });
    expect(detectVoiceLabelFromPath("Tenor_Ensaio.mp3")).toEqual({
      type: "audio",
      label: "Tenor",
    });
    expect(detectVoiceLabelFromPath("Barítono - Faixa 4.mp3")).toEqual({
      type: "audio",
      label: "Bass",
    });
    expect(detectVoiceLabelFromPath("Baixo.mp3")).toEqual({
      type: "audio",
      label: "Bass",
    });
    expect(detectVoiceLabelFromPath("Hino TUTTI.mp3")).toEqual({
      type: "audio",
      label: "Full",
    });
    expect(detectVoiceLabelFromPath("Hino Playback.mp3")).toEqual({
      type: "audio",
      label: "Instrumental",
    });
  });

  it("classifies plural voice names with active choir voiceId and leaves unknown files unrecognized", () => {
    const voices = [
      { id: "v-s", name: "Soprano", abbr: "S", aliases: ["soprano"], order: 1, active: true },
      { id: "v-c", name: "Contralto", abbr: "C", aliases: ["contralto"], order: 2, active: true },
      { id: "v-t", name: "Tenor", abbr: "T", aliases: ["tenor"], order: 3, active: true },
      { id: "v-b", name: "Baixo", abbr: "B", aliases: ["baixo"], order: 4, active: true },
    ];

    expect(classifySongUploadFile("Carnavalito - SOPRANOS.m4a", voices)).toEqual({
      recognized: true,
      type: "audio",
      label: "Soprano",
      voiceId: "v-s",
    });
    expect(classifySongUploadFile("Carnavalito - CONTRALTOS.m4a", voices)).toEqual({
      recognized: true,
      type: "audio",
      label: "Alto",
      voiceId: "v-c",
    });
    expect(classifySongUploadFile("Carnavalito - BARITONOS.m4a", voices)).toEqual({
      recognized: true,
      type: "audio",
      label: "Bass",
      voiceId: "v-b",
    });
    expect(classifySongUploadFile("Carnavalito - PRONUNCIA.m4a", voices)).toEqual({
      recognized: false,
      type: "audio",
      label: null,
    });
  });
});
