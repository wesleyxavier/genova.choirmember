import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IFileStorage } from "@/shared/domain/interfaces/ifile.storage";
import {
  CompositeFileStorage,
  STORAGE_PROVIDER_STORAGE_KEY,
} from "./composite-file.storage";

function createMockStorage(): IFileStorage {
  return {
    put: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(new Blob(["ok"])),
    delete: vi.fn().mockResolvedValue(undefined),
  };
}

describe("CompositeFileStorage", () => {
  beforeEach(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_PROVIDER_STORAGE_KEY);
    }
  });

  it("defaults to dropbox and routes to google-drive when selected", async () => {
    const dropbox = createMockStorage();
    const googleDrive = createMockStorage();
    const composite = new CompositeFileStorage(
      { dropbox, "google-drive": googleDrive },
      "dropbox"
    );

    const blob = new Blob(["test"]);
    await composite.put("Song/PDF - score.pdf", blob);
    expect(dropbox.put).toHaveBeenCalledWith("Song/PDF - score.pdf", blob);
    expect(googleDrive.put).not.toHaveBeenCalled();

    composite.setProvider("google-drive");
    await composite.get("Song/PDF - score.pdf");
    expect(googleDrive.get).toHaveBeenCalledWith("Song/PDF - score.pdf");
  });
});
