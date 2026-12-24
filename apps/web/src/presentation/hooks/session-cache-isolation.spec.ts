import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpSongRepository } from "@/infrastructure/db/http-song.repository";
import { getSnapshot, listSnapshots, replaceSnapshot } from "@/infrastructure/db/snapshot-store";
import { resetChoirDb } from "@/infrastructure/db/test-db";
import { getCurrentView } from "@/infrastructure/session/session-view";
import { writeSessionSnapshot } from "@/infrastructure/session/session-snapshot.storage";
import { clearClientSession, resetClientSessionForTests } from "@/presentation/hooks/use-user-role";
import { collect, jsonResponse, songFixture } from "@/test-support/swr-fixtures";

beforeEach(() => {
  resetClientSessionForTests();
  window.localStorage.clear();
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await resetChoirDb();
});

describe("cache and session (UC-06)", () => {
  it("logout and expired session keep the snapshots (cache is cache)", async () => {
    await replaceSnapshot("conductor:songs:", [songFixture({ id: "A" })]);
    await replaceSnapshot("chorister:songs:", [songFixture({ id: "B" })]);
    writeSessionSnapshot({ authenticated: true, role: "conductor", mode: "conductor" });

    clearClientSession();

    expect((await listSnapshots()).map((s) => s.key).sort()).toEqual(["chorister:songs:", "conductor:songs:"]);
    expect((await getSnapshot("conductor:songs:"))?.data).toHaveLength(1);
  });

  it("the chorister view never reads the conductor snapshot", async () => {
    await replaceSnapshot("conductor:songs:", [songFixture({ id: "draft", published: false })]);
    writeSessionSnapshot({ authenticated: true, role: "conductor", mode: "chorister" });
    expect(getCurrentView()).toBe("chorister");

    const fetchFn = vi.fn(async () => jsonResponse({ songs: [songFixture({ id: "pub" })] }));
    const results = await collect(new HttpSongRepository({ fetchFn, getView: getCurrentView }).list());

    expect(results.map((r) => r.source)).toEqual(["network"]);
    expect(results[0].data.map((s) => s.id)).toEqual(["pub"]);
    expect((await getSnapshot<unknown[]>("conductor:songs:"))?.data).toHaveLength(1);
  });

  it("switching the mode switches the key without clearing anything", async () => {
    writeSessionSnapshot({ authenticated: true, role: "conductor", mode: "conductor" });
    expect(getCurrentView()).toBe("conductor");
    writeSessionSnapshot({ authenticated: true, role: "conductor", mode: "chorister" });
    expect(getCurrentView()).toBe("chorister");
    writeSessionSnapshot({ authenticated: true, role: "conductor", mode: "conductor" });
    expect(getCurrentView()).toBe("conductor");
  });
});
