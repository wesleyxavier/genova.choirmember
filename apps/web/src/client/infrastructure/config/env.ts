export const DEFAULT_CHOIR_SLUG =
  process.env.NEXT_PUBLIC_DEFAULT_CORAL_SLUG?.trim() || "ipb-jardim-alvorada";

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3001";

export const GOOGLE_REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI?.trim() || `${APP_URL}/api/drive/callback`;

export const GOOGLE_DRIVE_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY?.trim() || "";
