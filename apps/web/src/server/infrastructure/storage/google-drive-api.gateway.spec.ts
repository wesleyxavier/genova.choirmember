import { afterEach, describe, expect, it } from "vitest";
import { GoogleDriveApiGateway } from "./google-drive-api.gateway";

describe("GoogleDriveApiGateway", () => {
  const originalEnv = {
    GOOGLE_DRIVE_CLIENT_EMAIL: process.env.GOOGLE_DRIVE_CLIENT_EMAIL,
    GOOGLE_DRIVE_PRIVATE_KEY: process.env.GOOGLE_DRIVE_PRIVATE_KEY,
    GOOGLE_DRIVE_FOLDER_ID: process.env.GOOGLE_DRIVE_FOLDER_ID,
  };

  afterEach(() => {
    process.env.GOOGLE_DRIVE_CLIENT_EMAIL = originalEnv.GOOGLE_DRIVE_CLIENT_EMAIL;
    process.env.GOOGLE_DRIVE_PRIVATE_KEY = originalEnv.GOOGLE_DRIVE_PRIVATE_KEY;
    process.env.GOOGLE_DRIVE_FOLDER_ID = originalEnv.GOOGLE_DRIVE_FOLDER_ID;
  });

  it("returns false from isConfigured() when any required env var is missing", () => {
    delete process.env.GOOGLE_DRIVE_CLIENT_EMAIL;
    delete process.env.GOOGLE_DRIVE_PRIVATE_KEY;
    delete process.env.GOOGLE_DRIVE_FOLDER_ID;

    const gateway = new GoogleDriveApiGateway();
    expect(gateway.isConfigured()).toBe(false);

    process.env.GOOGLE_DRIVE_CLIENT_EMAIL = "bot@project.iam.gserviceaccount.com";
    process.env.GOOGLE_DRIVE_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----";
    expect(gateway.isConfigured()).toBe(false);
  });

  it("returns true from isConfigured() when all required env vars are set", () => {
    process.env.GOOGLE_DRIVE_CLIENT_EMAIL = "bot@project.iam.gserviceaccount.com";
    process.env.GOOGLE_DRIVE_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----";
    process.env.GOOGLE_DRIVE_FOLDER_ID = "folder-123";

    const gateway = new GoogleDriveApiGateway();
    expect(gateway.isConfigured()).toBe(true);
  });
});
