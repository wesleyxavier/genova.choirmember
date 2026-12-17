import { NextRequest, NextResponse } from "next/server";
import { requireConductorSession } from "@/lib/auth/regente";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";

const GOOGLE_OAUTH_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_DRIVE_SCOPES = [
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

export async function GET(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.json(
      { error: "GOOGLE_DRIVE_CLIENT_ID is not configured" },
      { status: 500 }
    );
  }

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    `${request.nextUrl.origin}/api/drive/callback`;
  const choirId =
    request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;

  const authUrl = new URL(GOOGLE_OAUTH_AUTH_URL);
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", GOOGLE_DRIVE_SCOPES);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("state", choirId);

  if (request.nextUrl.searchParams.get("format") === "json") {
    return NextResponse.json({ url: authUrl.toString() }, { status: 200 });
  }

  return NextResponse.redirect(authUrl.toString());
}
