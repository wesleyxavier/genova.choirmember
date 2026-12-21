import { describe, expect, it, vi } from "vitest";
import { cached, choirFixture, collect, presentationFixture, songFixture, streamOf } from "@/test-support/swr-fixtures";
import { ListRepertoireUseCase } from "./list-repertoire.usecase";

function build() {
  return new ListRepertoireUseCase(
    { get: () => streamOf(cached(choirFixture())), update: vi.fn() },
    { list: () => streamOf(cached([presentationFixture()])), save: vi.fn(), delete: vi.fn() },
    {
      list: () =>
        streamOf(
          cached([
            songFixture({ id: "A", title: "Aleluia", published: true }),
            songFixture({ id: "B", title: "Bendito", published: false }),
          ])
        ),
      save: vi.fn(),
    }
  );
}

describe("ListRepertoireUseCase", () => {
  it("hides unpublished songs by default", async () => {
    const [result] = await collect(build().execute());
    expect(result.data.songs.map((s) => s.id)).toEqual(["A"]);
  });

  it("shows every song when onlyPublished is false", async () => {
    const [result] = await collect(build().execute(false));
    expect(result.data.songs.map((s) => s.id)).toEqual(["A", "B"]);
  });

  it("filters by title ignoring accents and case", () => {
    const useCase = build();
    const songs = [songFixture({ title: "Aleluia" }), songFixture({ id: "x", title: "Bênção" })];
    expect(useCase.filterByTitle(songs, "BENCAO").map((s) => s.id)).toEqual(["x"]);
    expect(useCase.filterByTitle(songs, "  ")).toBe(songs);
  });
});
