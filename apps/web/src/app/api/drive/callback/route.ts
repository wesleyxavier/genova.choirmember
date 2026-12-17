import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";
import { MongoDriveConnectionRepository } from "@/server/infrastructure/db/mongodb-drive-connection.repository";

const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";

const driveConnectionRepository = new MongoDriveConnectionRepository();

interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleUserInfoResponse {
  email?: string;
}

function redirectToSettings(request: NextRequest, errorCode?: string): NextResponse {
  const target = new URL("/configuracoes", request.nextUrl.origin);
  if (errorCode) {
    target.searchParams.set("driveError", errorCode);
  }
  return NextResponse.redirect(target);
}

export async function GET(request: NextRequest) {
  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) {
    return redirectToSettings(request, oauthError);
  }

  const code = request.nextUrl.searchParams.get("code")?.trim();
  if (!code) {
    return redirectToSettings(request, "missing_code");
  }

  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return redirectToSettings(request, "missing_oauth_credentials");
  }

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    `${request.nextUrl.origin}/api/drive/callback`;
  const choirId =
    request.nextUrl.searchParams.get("state")?.trim() || DEFAULT_CHOIR_ID;

  try {
    const tokenRes = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return redirectToSettings(request, "token_exchange_failed");
    }

    const tokens = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokens.access_token) {
      return redirectToSettings(request, "missing_access_token");
    }

    let refreshToken = tokens.refresh_token?.trim();
    if (!refreshToken) {
      const existingToken =
        await driveConnectionRepository.getDecryptedRefreshToken(
          choirId,
          "google-drive"
        );
      refreshToken = existingToken ?? undefined;
    }

    if (!refreshToken) {
      return redirectToSettings(request, "missing_refresh_token");
    }

    let accountEmail: string | undefined;
    const userInfoRes = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (userInfoRes.ok) {
      const userInfo = (await userInfoRes.json()) as GoogleUserInfoResponse;
      accountEmail = userInfo.email?.trim() || undefined;
    }

    const expiresAt =
      typeof tokens.expires_in === "number"
        ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
        : null;

    await driveConnectionRepository.saveWithPlainToken({
      choirId,
      provider: "google-drive",
      accountEmail,
      refreshToken,
      expiresAt,
    });

    return redirectToSettings(request);
  } catch {
    return redirectToSettings(request, "callback_failed");
  }
}
