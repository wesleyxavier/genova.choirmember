// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { noticeFixture, presentationFixture, songFixture } from "@/test-support/swr-fixtures";

const { publish } = vi.hoisted(() => ({ publish: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/infrastructure/cache/catalog-sync", () => ({ publishCatalogChange: publish }));

import {
  purgeTrashApi,
  restoreSongApi,
  saveNoticeApi,
  savePresentationApi,
  saveSongApi,
  softDeleteSongApi,
  updateChoirProfile,
} from "./api-client";

function stubApi(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => publish.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("writes publish the confirmed change without a GET (Q20)", () => {
  it("an update of a song publishes the fields the conductor sent, not the returned song", async () => {
    const fetchMock = stubApi({ song: songFixture({ id: "A", title: "Do servidor" }) });
    await saveSongApi({ id: "A", title: "Meu título", published: true, choirId: "default" });
    expect(publish).toHaveBeenCalledWith({
      kind: "song-patch",
      id: "A",
      patch: { title: "Meu título", published: true },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("a new song publishes the entity the API created (id and defaults come from the API)", async () => {
    const created = songFixture({ id: "new" });
    stubApi({ song: created });
    await saveSongApi({ title: "Novo" });
    expect(publish).toHaveBeenCalledWith({ kind: "song-upsert", song: created });
  });

  it("presentations: patch with id, upsert without", async () => {
    stubApi({ presentation: presentationFixture({ id: "p1" }) });
    await savePresentationApi({ id: "p1", name: "Culto" });
    expect(publish).toHaveBeenLastCalledWith({ kind: "presentation-patch", id: "p1", patch: { name: "Culto" } });
    await savePresentationApi({ name: "Novo" });
    expect(publish).toHaveBeenLastCalledWith({
      kind: "presentation-upsert",
      presentation: presentationFixture({ id: "p1" }),
    });
  });

  it("notices: patch with id, upsert without", async () => {
    stubApi({ notice: noticeFixture({ id: "n1" }) });
    await saveNoticeApi({ id: "n1", text: "x", active: false });
    expect(publish).toHaveBeenLastCalledWith({ kind: "notice-patch", id: "n1", patch: { text: "x", active: false } });
    await saveNoticeApi({ text: "novo" });
    expect(publish).toHaveBeenLastCalledWith({ kind: "notice-upsert", notice: noticeFixture({ id: "n1" }) });
  });

  it("choir profile publishes the patch", async () => {
    stubApi({ choir: { id: "default" } });
    await updateChoirProfile({ choirId: "default", name: "Novo" });
    expect(publish).toHaveBeenCalledWith({ kind: "choir-patch", patch: { name: "Novo" } });
  });

  it("trash, restore and purge", async () => {
    const trashed = songFixture({ id: "A", deleteAt: "2027-01-20T00:00:00Z" });
    stubApi({ song: trashed });
    await softDeleteSongApi("A");
    expect(publish).toHaveBeenLastCalledWith({ kind: "song-upsert", song: trashed });

    await restoreSongApi("A");
    expect(publish).toHaveBeenLastCalledWith({ kind: "song-restore", id: "A" });

    stubApi({ purgedCount: 1, purgedIds: ["A"] });
    await purgeTrashApi({ ids: ["A"] });
    expect(publish).toHaveBeenLastCalledWith({ kind: "songs-remove", ids: ["A"] });
  });

  it("a failed write publishes nothing and keeps the error", async () => {
    stubApi({ error: "title is required" }, 400);
    await expect(saveSongApi({ title: "" })).rejects.toThrow("title is required");
    stubApi({}, 401);
    await expect(saveNoticeApi({ text: "x" })).rejects.toThrow();
    expect(publish).not.toHaveBeenCalled();
  });
});
