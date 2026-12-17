import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  StorageFileEntry,
  UploadStorageFileInput,
  UploadStorageFileResult,
} from "../../domain/entities/storage-provider.entity";
import type { IStorageGateway } from "../../domain/interfaces/storage-gateway.interface";

export class LocalDiskStorageGateway implements IStorageGateway {
  readonly providerId = "local" as const;
  readonly providerName = "Local Disk";

  constructor(private readonly baseDirOverride?: string) {}

  private get baseDir(): string {
    return (
      this.baseDirOverride ??
      (process.env.LOCAL_STORAGE_DIR?.trim() ||
        path.join(os.tmpdir(), "choirmember-local-storage"))
    );
  }

  isConfigured(): boolean {
    if (this.baseDirOverride) return true;
    return process.env.STORAGE_DRIVER?.trim() === "local";
  }

  private resolveSafePath(relativePath: string): string {
    const resolvedBase = path.resolve(this.baseDir);
    const cleaned = relativePath.replace(/^[/\\]+/, "");
    const target = path.resolve(resolvedBase, cleaned);

    if (
      target !== resolvedBase &&
      !target.startsWith(`${resolvedBase}${path.sep}`)
    ) {
      throw new Error(`Invalid storage path: ${relativePath}`);
    }

    return target;
  }

  private toRelativePosix(fullPath: string): string {
    const resolvedBase = path.resolve(this.baseDir);
    const rel = path.relative(resolvedBase, fullPath);
    return `/${rel.split(path.sep).join("/")}`;
  }

  async upload(input: UploadStorageFileInput): Promise<UploadStorageFileResult> {
    const target = this.resolveSafePath(input.path);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, Buffer.from(input.content));
    return {
      path: this.toRelativePosix(target),
      size: input.content.byteLength,
    };
  }

  async list(targetPath: string): Promise<StorageFileEntry[]> {
    const resolved = this.resolveSafePath(targetPath);
    const entries: StorageFileEntry[] = [];

    const walk = async (dir: string): Promise<void> => {
      let dirEntries;
      try {
        dirEntries = await readdir(dir, { withFileTypes: true });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") {
          return;
        }
        throw err;
      }

      for (const entry of dirEntries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          entries.push({
            name: entry.name,
            path: this.toRelativePosix(full),
            size: 0,
            isFolder: true,
          });
          await walk(full);
        } else {
          const info = await stat(full);
          entries.push({
            name: entry.name,
            path: this.toRelativePosix(full),
            size: info.size,
            isFolder: false,
          });
        }
      }
    };

    await walk(resolved);
    return entries;
  }

  async download(targetPath: string): Promise<Uint8Array> {
    const resolved = this.resolveSafePath(targetPath);
    const buffer = await readFile(resolved);
    return new Uint8Array(buffer);
  }

  async createFolder(targetPath: string): Promise<{ path: string }> {
    const clean = targetPath.replace(/^[/\\]+|[/\\]+$/g, "").trim();
    if (!clean) {
      throw new Error("Folder path is required");
    }
    const resolved = this.resolveSafePath(clean);
    await mkdir(resolved, { recursive: true });
    return { path: clean.split(path.sep).join("/") };
  }

  async delete(targetPath: string): Promise<void> {
    const resolved = this.resolveSafePath(targetPath);
    await rm(resolved, { recursive: true, force: true });
  }
}
