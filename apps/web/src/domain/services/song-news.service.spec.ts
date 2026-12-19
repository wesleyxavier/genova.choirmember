import { describe, expect, it } from "vitest";
import type { Song } from "../entities/choir";
import {
  EMPTY_NEWS_STATE,
  listNews,
  markOpened,
  registerVisit,
} from "./song-news.service";

function song(id: string, createdAt: string, audioAt?: string): Song {
  return {
    id,
    choirId: "default",
    presentationId: "",
    title: id,
    note: null,
    published: true,
    createdAt,
    updatedAt: createdAt,
    files: audioAt
      ? [{
          id: `${id}-audio`, songId: id, type: "audio", label: "Tenor", fileName: "t",
          storageKey: "k", mimeType: "audio/ogg", sizeBytes: 1, active: true, uploadedAt: audioAt,
        }]
      : [],
  };
}

const T1 = "2026-12-01T00:00:00.000Z";
const T2 = "2026-12-10T00:00:00.000Z";
const T3 = "2026-12-15T00:00:00.000Z";

describe("song news", () => {
  it("marks nothing as new on the first visit of the device", () => {
    const state = registerVisit(EMPTY_NEWS_STATE, [song("a", T1, T1)], T2);
    expect(state).toEqual({ lastVisit: T2, knownSongIds: ["a"], pending: {} });
  });

  it("keeps a badge across visits until the song is opened", () => {
    const songs = [song("a", T1, T1)];
    let state = registerVisit({ lastVisit: T1, knownSongIds: [], pending: {} }, songs, T2);
    state = registerVisit(state, songs, T3);
    expect(state.pending).toEqual({ a: "new" });
    state = registerVisit(markOpened(state, "a"), songs, T3);
    expect(state.pending).toEqual({});
  });

  it("marks audio sent after the last visit as updated", () => {
    const state = { lastVisit: T2, knownSongIds: ["a"], pending: {} };
    expect(registerVisit(state, [song("a", T1, T3)], T3).pending).toEqual({ a: "audio" });
    expect(registerVisit(state, [song("a", T1, T1)], T3).pending).toEqual({});
  });

  it("marks a song that became visible after the last visit as new", () => {
    const state = { lastVisit: T2, knownSongIds: ["a"], pending: {} };
    expect(registerVisit(state, [song("a", T1, T1), song("b", T1, T1)], T3).pending).toEqual({
      b: "new",
    });
  });

  it("is idempotent for the same visit", () => {
    const songs = [song("a", T1, T3)];
    const once = registerVisit({ lastVisit: T2, knownSongIds: ["a"], pending: {} }, songs, T3);
    expect(registerVisit(once, songs, T3)).toEqual(once);
  });

  it("drops songs that are no longer visible and sorts the newest first", () => {
    const songs = [song("old", T1), song("audio", T1, T2), song("fresh", T3)];
    const state = {
      lastVisit: T3,
      knownSongIds: [],
      pending: { old: "new", audio: "audio", fresh: "new", gone: "new" } as const,
    };
    expect(listNews(state, songs).map((n) => `${n.song.id}:${n.kind}`)).toEqual([
      "fresh:new",
      "audio:audio",
      "old:new",
    ]);
  });
});
