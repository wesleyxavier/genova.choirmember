import { describe, expect, it } from "vitest";
import { choirFixture, noticeFixture, presentationFixture, songFixture } from "@/test-support/swr-fixtures";
import {
  applyToChoir,
  applyToNotices,
  applyToPresentations,
  applyToSongs,
  resolveRestore,
} from "./catalog-change.service";

const A = songFixture({ id: "A", title: "Aleluia" });
const B = songFixture({ id: "B", title: "Bendito" });
const trashed = songFixture({ id: "T", deleteAt: "2027-01-20T00:00:00Z" });

describe("applyToSongs", () => {
  it("patches only the fields that were sent and ignores undefined", () => {
    const next = applyToSongs([A, B], { kind: "song-patch", id: "A", patch: { title: "Novo", note: undefined } });
    expect(next[0]).toMatchObject({ id: "A", title: "Novo", note: A.note });
    expect(next[1]).toBe(B);
  });

  it("keeps the same list when the song is not in it", () => {
    const list = [A];
    expect(applyToSongs(list, { kind: "song-patch", id: "zzz", patch: { title: "x" } })).toBe(list);
  });

  it("adds a new song, and replaces an existing one", () => {
    expect(applyToSongs([A], { kind: "song-upsert", song: B }).map((s) => s.id)).toEqual(["A", "B"]);
    const changed = { ...A, title: "Outro" };
    expect(applyToSongs([A, B], { kind: "song-upsert", song: changed })[0].title).toBe("Outro");
  });

  it("moves a trashed song out of the normal list and into the trash lists", () => {
    const toTrash = { ...A, deleteAt: "2027-01-20T00:00:00Z" };
    const change = { kind: "song-upsert", song: toTrash } as const;
    expect(applyToSongs([A, B], change).map((s) => s.id)).toEqual(["B"]);
    expect(applyToSongs([], change, { trashOnly: true }).map((s) => s.id)).toEqual(["A"]);
    expect(applyToSongs([A], change, { includeTrash: true })[0].deleteAt).toBeDefined();
  });

  it("does not add a trashed song to the normal list", () => {
    const list = [A];
    expect(applyToSongs(list, { kind: "song-upsert", song: trashed })).toBe(list);
  });

  it("removes purged songs", () => {
    expect(applyToSongs([A, B, trashed], { kind: "songs-remove", ids: ["T", "A"] }, { trashOnly: true }).map((s) => s.id)).toEqual(["B"]);
  });

  it("ignores changes of other resources", () => {
    const list = [A];
    expect(applyToSongs(list, { kind: "notice-remove", id: "n1" })).toBe(list);
  });
});

describe("resolveRestore", () => {
  it("turns restore into an upsert without deleteAt", () => {
    const change = resolveRestore({ kind: "song-restore", id: "T" }, [A, trashed]);
    expect(change).toMatchObject({ kind: "song-upsert", song: { id: "T" } });
    expect(change && change.kind === "song-upsert" && "deleteAt" in change.song).toBe(false);
  });

  it("returns null when the song is unknown", () => {
    expect(resolveRestore({ kind: "song-restore", id: "zzz" }, [A])).toBeNull();
  });
});

describe("applyToPresentations / Notices / Choir", () => {
  it("patches, adds and removes presentations", () => {
    const p1 = presentationFixture({ id: "p1" });
    const p2 = presentationFixture({ id: "p2" });
    expect(applyToPresentations([p1], { kind: "presentation-patch", id: "p1", patch: { name: "Novo" } })[0].name).toBe("Novo");
    expect(applyToPresentations([p1], { kind: "presentation-upsert", presentation: p2 })).toHaveLength(2);
    expect(applyToPresentations([p1, p2], { kind: "presentation-remove", id: "p1" }).map((p) => p.id)).toEqual(["p2"]);
  });

  it("patches, adds and removes notices", () => {
    const n1 = noticeFixture({ id: "n1" });
    expect(applyToNotices([n1], { kind: "notice-patch", id: "n1", patch: { active: false } })[0].active).toBe(false);
    expect(applyToNotices([n1], { kind: "notice-upsert", notice: noticeFixture({ id: "n2" }) })).toHaveLength(2);
    expect(applyToNotices([n1], { kind: "notice-remove", id: "n1" })).toEqual([]);
  });

  it("merges the choir patch", () => {
    const choir = choirFixture();
    expect(applyToChoir(choir, { kind: "choir-patch", patch: { name: "Novo", church: undefined } })).toMatchObject({
      name: "Novo",
      church: choir.church,
    });
    expect(applyToChoir(choir, { kind: "notice-remove", id: "x" })).toBe(choir);
  });
});
