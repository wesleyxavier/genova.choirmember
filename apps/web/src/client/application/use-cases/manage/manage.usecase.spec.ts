import { describe, expect, it, vi } from "vitest";
import { ValidationError } from "@/shared/domain/errors/domain.error";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import { SaveSongUseCase } from "./save-song.usecase";

describe("SaveSongUseCase", () => {
  it("validates required title", async () => {
    const mockRepo: ISongRepository = {
      listByChoir: vi.fn(),
      listByPresentation: vi.fn(),
      findById: vi.fn(),
      save: vi.fn(),
      deletePermanently: vi.fn(),
    };
    const useCase = new SaveSongUseCase(mockRepo);
    await expect(
      useCase.execute({
        choirId: "c1",
        presentationId: "p1",
        title: "   ",
      })
    ).rejects.toThrow(ValidationError);
  });
});
