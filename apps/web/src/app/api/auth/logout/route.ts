import { NextResponse } from "next/server";
import { getIronSession, webCookies } from "iron-session";
import {
  buildRegenteSessionOptions,
  getSessionSecret,
  REGENTE_SESSION_COOKIE_NAME,
  type RegenteSessionData,
} from "@/server/auth/regente";

export async function POST(request: Request) {
  const response = NextResponse.json({ authenticated: false }, { status: 200 });
  const secret = getSessionSecret();

  if (secret) {
    const session = await getIronSession<RegenteSessionData>(
      webCookies(request, response),
      buildRegenteSessionOptions(secret)
    );
    session.destroy();
  }

  response.cookies.set(REGENTE_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    path: "/",
  });

  return response;
}
