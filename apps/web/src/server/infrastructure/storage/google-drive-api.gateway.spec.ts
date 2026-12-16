import { afterEach, describe, expect, it } from "vitest";
import { GoogleDriveApiGateway } from "./google-drive-api.gateway";

describe("GoogleDriveApiGateway", () => {
  const envKeys = [
    "GOOGLE_DRIVE_CLIENT_ID",
    "GOOGLE_DRIVE_CLIENT_SECRET",
    "GOOGLE_DRIVE_REFRESH_TOKEN",
    "GOOGLE_DRIVE_CLIENT_EMAIL",
    "GOOGLE_DRIVE_PRIVATE_KEY",
    "GOOGLE_DRIVE_FOLDER_ID",
  ] as const;

  const originalEnv: Record<string, string | undefined> = Object.fromEntries(
    envKeys.map((key) => [key, process.env[key]])
  );

  const clearDriveEnv = () => {
    for (const key of envKeys) {
      delete process.env[key];
    }
  };

  afterEach(() => {
    for (const key of envKeys) {
      const value = originalEnv[key];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it("returns false from isConfigured() when any required env var is missing", () => {
    clearDriveEnv();

    const gateway = new GoogleDriveApiGateway();
    expect(gateway.isConfigured()).toBe(false);

    process.env.GOOGLE_DRIVE_CLIENT_EMAIL = "bot@project.iam.gserviceaccount.com";
    process.env.GOOGLE_DRIVE_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----";
    expect(gateway.isConfigured()).toBe(false);

    clearDriveEnv();
    process.env.GOOGLE_DRIVE_CLIENT_ID = "client-id";
    process.env.GOOGLE_DRIVE_CLIENT_SECRET = "client-secret";
    process.env.GOOGLE_DRIVE_FOLDER_ID = "folder-123";
    expect(gateway.isConfigured()).toBe(false);
  });

  it("returns true from isConfigured() when Service Account env vars are set", () => {
    clearDriveEnv();
    process.env.GOOGLE_DRIVE_CLIENT_EMAIL = "bot@project.iam.gserviceaccount.com";
    process.env.GOOGLE_DRIVE_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----";
    process.env.GOOGLE_DRIVE_FOLDER_ID = "folder-123";

    const gateway = new GoogleDriveApiGateway();
    expect(gateway.isConfigured()).toBe(true);
  });

  it("returns true from isConfigured() when OAuth2 env vars are set", () => {
    clearDriveEnv();
    process.env.GOOGLE_DRIVE_CLIENT_ID = "client-id";
    process.env.GOOGLE_DRIVE_CLIENT_SECRET = "client-secret";
    process.env.GOOGLE_DRIVE_REFRESH_TOKEN = "refresh-token";
    process.env.GOOGLE_DRIVE_FOLDER_ID = "folder-123";

    const gateway = new GoogleDriveApiGateway();
    expect(gateway.isConfigured()).toBe(true);
  });
});
