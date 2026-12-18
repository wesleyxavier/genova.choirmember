import { describe, expect, it } from "vitest";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import {
  isPresentationActive,
  isPresentationScheduled,
  isSongActiveForChoristers,
  isSongReadableByChoristers,
  isWithinActivePeriod,
} from "./chorister-access.service";

function song(patch: Partial<Song> = {}): Song {
  return {
    id: "s1",
    choirId: "default",
    presentationId: "",
    title: "Hino",
    note: null,
    published: true,
    status: "ativa",
    deleteAt: null,
    createdAt: "",
    updatedAt: "",
    files: [],
    ...patch,
  };
}

function presentation(patch: Partial<Presentation> = {}): Presentation {
  return {
    id: "p1",
    choirId: "default",
    name: "Culto",
    status: "publicada",
    order: 1,
    driveUrl: null,
    published: true,
    songs: [{ songId: "s1", order: 1 }],
    ...patch,
  };
}

describe("isSongActiveForChoristers", () => {
  it("allows a published standalone song", () => {
    expect(isSongActiveForChoristers(song(), [])).toBe(true);
    expect(isSongActiveForChoristers(song(), [presentation({ songs: [] })])).toBe(true);
  });

  it.each(["publicada", "current", "realizada", "past"] as const)(
    "allows a song of a published presentation with status %s",
    (status) => {
      expect(isSongActiveForChoristers(song(), [presentation({ status })])).toBe(true);
    }
  );

  it.each([
    ["unpublished", { published: false }],
    ["in preparation", { status: "preparacao" as const }],
    ["archived", { status: "arquivada" as const }],
  ])("blocks a song that is only in a presentation that is %s", (_name, patch) => {
    expect(isSongActiveForChoristers(song(), [presentation(patch)])).toBe(false);
  });

  it("blocks by song.presentationId even without a song reference", () => {
    expect(
      isSongActiveForChoristers(song({ presentationId: "p1" }), [
        presentation({ published: false, songs: [] }),
      ])
    ).toBe(false);
  });

  it("allows when at least one of the presentations is active", () => {
    expect(
      isSongActiveForChoristers(song(), [
        presentation({ published: false }),
        presentation({ id: "p2" }),
      ])
    ).toBe(true);
  });

  it("ignores presentations of another choir", () => {
    expect(
      isSongActiveForChoristers(song(), [presentation({ choirId: "other", published: false })])
    ).toBe(true);
  });

  it.each([
    ["unpublished", { published: false }],
    ["a draft", { status: "rascunho" as const }],
    ["archived", { status: "arquivada" as const }],
    ["in the trash", { deleteAt: "2027-01-01T00:00:00.000Z" }],
  ])("blocks a song that is %s, even in an active presentation", (_name, patch) => {
    expect(isSongActiveForChoristers(song(patch), [presentation()])).toBe(false);
    expect(isSongActiveForChoristers(song(patch), [])).toBe(false);
  });

  it("enforces activeFrom / activeUntil inclusive windows and scheduled future presentations", () => {
    const pres = presentation({
      activeFrom: "2026-12-10",
      activeUntil: "2026-12-20",
    });
    expect(isWithinActivePeriod("2026-12-10", "2026-12-20", "2026-12-10")).toBe(true);
    expect(isWithinActivePeriod("2026-12-10", "2026-12-20", "2026-12-20")).toBe(true);
    expect(isPresentationScheduled(pres, "2026-12-09")).toBe(true);
    expect(isPresentationActive(pres, "2026-12-09")).toBe(false);
    expect(isPresentationActive(pres, "2026-12-15")).toBe(true);
    expect(isPresentationActive(pres, "2026-12-21")).toBe(false);

    const loose = song({ activeFrom: "2026-12-10", activeUntil: "2026-12-20" });
    expect(isSongActiveForChoristers(loose, [], "2026-12-09")).toBe(false);
    expect(isSongActiveForChoristers(loose, [], "2026-12-15")).toBe(true);
    expect(isSongActiveForChoristers(loose, [], "2026-12-21")).toBe(false);
  });

  it("allows reading status=disponivel without queuing it for active auto-download unless in active presentation", () => {
    const available = song({ status: "disponivel" });
    expect(isSongActiveForChoristers(available, [])).toBe(false);
    expect(isSongReadableByChoristers(available, [])).toBe(true);
    expect(isSongActiveForChoristers(available, [presentation()])).toBe(true);
  });
});
