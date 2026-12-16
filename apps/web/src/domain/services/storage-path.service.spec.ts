import { describe, expect, it } from "vitest";
import {
  buildHumanStorageKey,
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
});
