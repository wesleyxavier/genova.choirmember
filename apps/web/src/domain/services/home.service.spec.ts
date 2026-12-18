import { describe, expect, it } from "vitest";
import type { ChoirVoice, Presentation, Song } from "../entities/choir";
import type { SongFile } from "../entities/song-file";
import {
  computeSongMaterial,
  findNextPresentation,
  formatDuration,
  listPresentationSongs,
  songDurationSec,
} from "./home.service";

function presentation(id: string, patch: Partial<Presentation> = {}): Presentation {
  return {
    id,
    choirId: "default",
    name: id,
    status: "publicada",
    order: 1,
    driveUrl: null,
    published: true,
    ...patch,
  };
}

function file(label: string, patch: Partial<SongFile> = {}): SongFile {
  return {
    id: label,
    songId: "s",
    type: label === "PDF" ? "pdf" : "audio",
    label: label as SongFile["label"],
    fileName: label,
    storageKey: label,
    mimeType: "x",
    sizeBytes: 1,
    active: true,
    uploadedAt: "2026-12-01T00:00:00.000Z",
    ...patch,
  };
}

function song(id: string, files: SongFile[] = [], presentationId = ""): Song {
  return {
    id,
    choirId: "default",
    presentationId,
    title: id,
    note: null,
    published: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
    createdAt: "2026-12-01T00:00:00.000Z",
    files,
  };
}

const voice = (id: string, name: string, abbr: string, order: number): ChoirVoice => ({
  id,
  name,
  abbr,
  aliases: [name.toLowerCase()],
  order,
  active: true,
});
const voices = [
  voice("v-s", "Soprano", "S", 1),
  voice("v-c", "Contralto", "C", 2),
  voice("v-t", "Tenor", "T", 3),
  voice("v-b", "Baixo", "B", 4),
];

describe("findNextPresentation", () => {
  const today = "2026-12-16";

  it("picks the closest future date, regardless of order", () => {
    const list = [
      presentation("natal", { order: 1, date: "2026-12-25" }),
      presentation("domingo", { order: 2, date: "2026-12-20" }),
    ];
    expect(findNextPresentation(list, today)?.id).toBe("domingo");
  });

  it("uses the time to break a tie on the same day", () => {
    const list = [
      presentation("noite", { date: "2026-12-20", time: "19:00" }),
      presentation("manha", { date: "2026-12-20", time: "09:00" }),
    ];
    expect(findNextPresentation(list, today)?.id).toBe("manha");
  });

  it("keeps a presentation that happens today and drops past ones", () => {
    const list = [
      presentation("ontem", { date: "2026-12-15" }),
      presentation("hoje", { date: today }),
    ];
    expect(findNextPresentation(list, today)?.id).toBe("hoje");
  });

  it("puts undated presentations after the dated ones, by order", () => {
    const undated = [presentation("b", { order: 2 }), presentation("a", { order: 1 })];
    expect(findNextPresentation(undated, today)?.id).toBe("a");
    expect(
      findNextPresentation([...undated, presentation("c", { date: "2027-01-01" })], today)?.id
    ).toBe("c");
  });

  it.each([
    ["realizada", { status: "realizada" as const }],
    ["past", { status: "past" as const }],
    ["arquivada", { status: "arquivada" as const }],
    ["preparacao", { status: "preparacao" as const }],
    ["unpublished", { published: false }],
  ])("has no fallback to a %s presentation", (_name, patch) => {
    expect(findNextPresentation([presentation("x", patch)], today)).toBeNull();
  });
});

describe("listPresentationSongs", () => {
  it("follows ref.order, not the order of the library", () => {
    const p = presentation("p", {
      songs: [
        { songId: "c", order: 3 },
        { songId: "a", order: 1 },
        { songId: "b", order: 2 },
      ],
    });
    const songs = [song("b"), song("c"), song("a"), song("other")];
    expect(listPresentationSongs(p, songs).map((s) => s.id)).toEqual(["a", "b", "c"]);
  });

  it("skips references to songs that are not visible", () => {
    const p = presentation("p", { songs: [{ songId: "gone", order: 1 }] });
    expect(listPresentationSongs(p, [song("a")])).toEqual([]);
  });

  it("falls back to presentationId when there are no references", () => {
    const songs = [song("a", [], "p"), song("b", [], "q")];
    expect(listPresentationSongs(presentation("p"), songs).map((s) => s.id)).toEqual(["a"]);
  });
});

describe("computeSongMaterial", () => {
  it("is complete with a PDF and one audio per active voice", () => {
    const result = computeSongMaterial(
      song("hino", ["PDF", "Soprano", "Alto", "Tenor", "Bass", "Full"].map((l) => file(l))),
      voices
    );
    expect(result.complete).toBe(true);
    expect(result.hasFull).toBe(true);
    expect(result.hasPlayback).toBe(false);
  });

  it("is incomplete without the PDF", () => {
    const result = computeSongMaterial(
      song("castelo", ["Soprano", "Alto", "Tenor", "Bass"].map((l) => file(l))),
      voices
    );
    expect(result).toMatchObject({ complete: false, hasPdf: false, missingVoices: [] });
  });

  it("lists the voices without audio", () => {
    const result = computeSongMaterial(
      song("grandioso", ["PDF", "Soprano", "Alto", "Instrumental"].map((l) => file(l))),
      voices
    );
    expect(result.complete).toBe(false);
    expect(result.hasPlayback).toBe(true);
    expect(result.missingVoices.map((v) => v.name)).toEqual(["Tenor", "Baixo"]);
  });

  it("ignores inactive files and inactive voices", () => {
    const result = computeSongMaterial(
      song("x", [file("PDF"), file("Soprano", { active: false })]),
      [voices[0], { ...voices[2], active: false }]
    );
    expect(result.missingVoices.map((v) => v.name)).toEqual(["Soprano"]);
  });

  it("matches a file by voiceId when it has one", () => {
    const result = computeSongMaterial(
      song("x", [file("PDF"), file("Qualquer", { voiceId: "v-s" })]),
      [voices[0]]
    );
    expect(result.complete).toBe(true);
  });
});

describe("song duration", () => {
  it("is null when no audio has a known length", () => {
    expect(songDurationSec(song("x", [file("PDF"), file("Tenor")]))).toBeNull();
  });

  it("prefers the track with all voices, otherwise takes the longest", () => {
    const tracks = [file("Tenor", { durationSec: 240 }), file("Bass", { durationSec: 250 })];
    expect(songDurationSec(song("x", tracks))).toBe(250);
    expect(songDurationSec(song("x", [...tracks, file("Full", { durationSec: 225 })]))).toBe(225);
  });

  it("formats as m:ss", () => {
    expect(formatDuration(225)).toBe("3:45");
    expect(formatDuration(310)).toBe("5:10");
    expect(formatDuration(59.6)).toBe("1:00");
  });

  it("picks earliest upcoming date across dates[] and filters outside active period", () => {
    const pastAndFuture = presentation("multi", {
      dates: ["2026-12-01", "2026-12-25"],
    });
    const later = presentation("later", {
      dates: ["2026-12-28"],
    });
    const scheduled = presentation("scheduled", {
      dates: ["2026-12-18"],
      activeFrom: "2026-12-20",
    });
    expect(findNextPresentation([later, scheduled, pastAndFuture], "2026-12-17")?.id).toBe("multi");
  });
});
