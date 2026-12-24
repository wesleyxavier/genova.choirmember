import { describe, expect, it, vi } from "vitest";
import {
  cached,
  choirFixture,
  collect,
  fresh,
  presentationFixture,
  songFixture,
  streamOf,
} from "@/test-support/swr-fixtures";
import { LoadHomeUseCase } from "./load-home.usecase";

describe("LoadHomeUseCase", () => {
  it("builds the home data from the cache and then from the network", async () => {
    const presentations = [
      presentationFixture({ id: "p1", status: "past" }),
      presentationFixture({ id: "p2", status: "current" }),
    ];
    const useCase = new LoadHomeUseCase(
      { get: vi.fn(() => streamOf(cached(choirFixture()), fresh(choirFixture(), false))), update: vi.fn() },
      { list: vi.fn(() => streamOf(cached(presentations), fresh(presentations, false))), save: vi.fn(), delete: vi.fn() },
      {
        list: vi.fn(() =>
          streamOf(
            cached([songFixture({ id: "A", published: true })]),
            fresh([songFixture({ id: "A", published: true }), songFixture({ id: "B", published: false })])
          )
        ),
        save: vi.fn(),
      }
    );

    const results = await collect(useCase.execute());

    expect(results[0].source).toBe("cache");
    expect(results[0].data.allSongs).toHaveLength(1);
    const last = results.at(-1)!;
    expect(last.source).toBe("network");
    expect(last.data.allSongs).toHaveLength(2);
    expect(last.data.publishedSongs.map((s) => s.id)).toEqual(["A"]);
    expect(last.data.currentPresentation?.id).toBe("p2");
  });

  it("falls back to the first presentation, then to null", async () => {
    const make = (presentations: ReturnType<typeof presentationFixture>[]) =>
      new LoadHomeUseCase(
        { get: () => streamOf(cached(choirFixture())), update: vi.fn() },
        { list: () => streamOf(cached(presentations)), save: vi.fn(), delete: vi.fn() },
        { list: () => streamOf(cached([])), save: vi.fn() }
      );
    const first = await collect(make([presentationFixture({ id: "x", status: "past" })]).execute());
    expect(first[0].data.currentPresentation?.id).toBe("x");
    const none = await collect(make([]).execute());
    expect(none[0].data.currentPresentation).toBeNull();
  });
});
