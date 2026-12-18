import { afterEach, describe, expect, it, vi } from "vitest";
import * as driveCallback from "@/app/api/drive/callback/route";
import * as driveConnect from "@/app/api/drive/connect/route";
import * as driveConnection from "@/app/api/drive/connection/route";
import * as storageDownload from "@/app/api/storage/download/route";
import * as dropboxUpload from "@/app/api/storage/dropbox/upload/route";
import * as storageFolder from "@/app/api/storage/folder/route";
import * as googleDriveUpload from "@/app/api/storage/google-drive/upload/route";
import * as storageList from "@/app/api/storage/list/route";
import * as storageProviders from "@/app/api/storage/providers/route";
import * as importGoogleDrive from "./route";

const routes = {
  "/api/drive/callback": driveCallback,
  "/api/drive/connect": driveConnect,
  "/api/drive/connection": driveConnection,
  "/api/import/google-drive": importGoogleDrive,
  "/api/storage/download": storageDownload,
  "/api/storage/dropbox/upload": dropboxUpload,
  "/api/storage/folder": storageFolder,
  "/api/storage/google-drive/upload": googleDriveUpload,
  "/api/storage/list": storageList,
  "/api/storage/providers": storageProviders,
};

describe("Google Drive and Dropbox routes (disabled in Stage 1)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  for (const [path, route] of Object.entries(routes)) {
    it(`${path} answers 404 for every method without an external call`, () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);
      for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"] as const) {
        expect(route[method]().status).toBe(404);
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  }
});
