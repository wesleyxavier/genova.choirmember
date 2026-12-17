import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LocalDiskStorageGateway } from "./local-disk-storage.gateway";

describe("LocalDiskStorageGateway", () => {
  let tempDir: string;
  let gateway: LocalDiskStorageGateway;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "choirmember-local-test-"));
    gateway = new LocalDiskStorageGateway(tempDir);
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("uploads, lists, downloads, creates folder, and deletes files", async () => {
    expect(gateway.isConfigured()).toBe(true);

    const folder = await gateway.createFolder("/Cantata/2026");
    expect(folder).toEqual({ path: "Cantata/2026" });

    const uploaded = await gateway.upload({
      path: "/Cantata/2026/santo.pdf",
      content: new Uint8Array([1, 2, 3, 4]),
    });
    expect(uploaded).toEqual({ path: "/Cantata/2026/santo.pdf", size: 4 });

    const entries = await gateway.list("/");
    expect(entries.some((e) => e.path === "/Cantata/2026/santo.pdf" && !e.isFolder)).toBe(true);

    const downloaded = await gateway.download("/Cantata/2026/santo.pdf");
    expect(Array.from(downloaded)).toEqual([1, 2, 3, 4]);

    await gateway.delete("/Cantata/2026/santo.pdf");
    const afterDelete = await gateway.list("/Cantata/2026");
    expect(afterDelete).toEqual([]);
  });

  it("rejects path traversal attempts", async () => {
    await expect(gateway.download("../../etc/passwd")).rejects.toThrow(
      /Invalid storage path/
    );
  });
});
