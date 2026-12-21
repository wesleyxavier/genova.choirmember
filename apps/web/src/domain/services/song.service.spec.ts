import { describe, expect, it } from "vitest";
import { MAX_PDF_BYTES } from "@/domain/constants/choir.constants";
import type { Song } from "@/domain/entities/choir";
import { FileLimitError } from "@/domain/errors/domain.error";
import {
  computeSongStatus,
  listPendingAttention,
  normalizeSearchText,
  validateFileUpload,
} from "./song.service";

describe("song.service", () => {
  it("normalizes search text removing accents and case", () => {
    expect(normalizeSearchText("  Canção da Alvorada ")).toBe("cancao da alvorada");
  });

  it("classifies song status correctly", () => {
    const base: Song = {
      id: "m1",
      choirId: "c1",
      presentationId: "a1",
      title: "Hymn",
      note: null,
      published: true,
      updatedAt: "2026-12-09T00:00:00.000Z",
      createdAt: "2026-12-09T00:00:00.000Z",
      files: [],
    };
    expect(computeSongStatus(base)).toBe("draft");

    expect(
      computeSongStatus({
        ...base,
        files: [
          {
            id: "1",
            songId: "m1",
            type: "pdf",
            label: "PDF",
            fileName: "a.pdf",
            storageKey: "k1",
            mimeType: "application/pdf",
            sizeBytes: 100,
            active: true,
            uploadedAt: "2026-12-09T00:00:00.000Z",
          },
        ],
      })
    ).toBe("no_audio");
  });

  it("lists only pending songs in needs attention", () => {
    const ready: Song = {
      id: "m1",
      choirId: "c1",
      presentationId: "a1",
      title: "Ready",
      note: null,
      published: true,
      updatedAt: "2026-12-09T00:00:00.000Z",
      createdAt: "2026-12-09T00:00:00.000Z",
      files: [
        {
          id: "1",
          songId: "m1",
          type: "pdf",
          label: "PDF",
          fileName: "a.pdf",
          storageKey: "k1",
          mimeType: "application/pdf",
          sizeBytes: 100,
          active: true,
          uploadedAt: "2026-12-09T00:00:00.000Z",
        },
        {
          id: "2",
          songId: "m1",
          type: "audio",
          label: "Full",
          fileName: "a.mp3",
          storageKey: "k2",
          mimeType: "audio/mpeg",
          sizeBytes: 100,
          active: true,
          uploadedAt: "2026-12-09T00:00:00.000Z",
        },
      ],
    };
    const noAudio: Song = { ...ready, id: "m2", title: "Castle", files: [ready.files[0]] };
    expect(listPendingAttention([ready, noAudio])).toEqual([
      { songId: "m2", title: "Castle", status: "no_audio" },
    ]);
  });

  it("rejects PDF and audio above 4.5 MB", () => {
    expect(MAX_PDF_BYTES).toBe(4.5 * 1024 * 1024);
    expect(() => validateFileUpload("pdf", MAX_PDF_BYTES + 1)).toThrow(FileLimitError);
    expect(() => validateFileUpload("pdf", MAX_PDF_BYTES)).not.toThrow();
    expect(() => validateFileUpload("audio", MAX_PDF_BYTES + 1)).toThrow(FileLimitError);
  });
});
