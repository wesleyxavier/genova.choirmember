import { describe, expect, it, vi } from "vitest";
import { ValidationError } from "@/domain/errors/domain.error";
import { cached, fresh, presentationFixture, songFixture, streamOf } from "@/test-support/swr-fixtures";
import { LinkSongsToPresentationUseCase } from "./link-songs-to-presentation.usecase";

function build(songs = [songFixture({ id: "A" }), songFixture({ id: "B" })]) {
  const save = vi.fn(async (input: { id?: string; presentationId?: string; title: string }) =>
    songFixture({ id: input.id, presentationId: input.presentationId, title: input.title })
  );
  const useCase = new LinkSongsToPresentationUseCase(
    { list: () => streamOf(cached([presentationFixture({ id: "p1" })])), save: vi.fn(), delete: vi.fn() },
    { list: () => streamOf(cached(songs), fresh(songs, false)), save }
  );
  return { useCase, save };
}

describe("LinkSongsToPresentationUseCase", () => {
  it("saves each song with the presentation through the real POST contract", async () => {
    const { useCase, save } = build();
    const { updatedSongs } = await useCase.execute({ songIds: ["A", "B"], targetPresentationId: "p1" });
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenCalledWith({ id: "A", choirId: "default", presentationId: "p1", title: "Hino Novo" });
    expect(updatedSongs.map((s) => s.presentationId)).toEqual(["p1", "p1"]);
  });

  it("validates the input", async () => {
    const { useCase } = build();
    await expect(useCase.execute({ songIds: ["A"], targetPresentationId: " " })).rejects.toThrow(ValidationError);
    await expect(useCase.execute({ songIds: [], targetPresentationId: "p1" })).rejects.toThrow(ValidationError);
  });

  it("fails for an unknown presentation or song", async () => {
    const { useCase, save } = build();
    await expect(useCase.execute({ songIds: ["A"], targetPresentationId: "nope" })).rejects.toThrow("Presentation not found");
    await expect(useCase.execute({ songIds: ["zzz"], targetPresentationId: "p1" })).rejects.toThrow("Song not found");
    expect(save).not.toHaveBeenCalled();
  });

  it("rejects a song of another choir", async () => {
    const { useCase } = build([songFixture({ id: "A", choirId: "other" })]);
    await expect(useCase.execute({ songIds: ["A"], targetPresentationId: "p1" })).rejects.toThrow("does not belong");
  });
});
