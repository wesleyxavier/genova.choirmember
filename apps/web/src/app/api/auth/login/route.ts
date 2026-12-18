import { NextResponse } from "next/server";
import { getIronSession, webCookies } from "iron-session";
import {
  buildRegenteSessionOptions,
  checkRateLimit,
  getClientIp,
  getSessionSecret,
  recordFailedAttempt,
  type RegenteSessionData,
  resetRateLimit,
  verifyRegenteCredentials,
} from "@/server/auth/regente";

export async function POST(request: Request) {
  let body: { email?: unknown; pin?: unknown } | null = null;
  try {
    body = (await request.json()) as { email?: unknown; pin?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const secret = getSessionSecret();
  if (!secret) {
    console.error(
      "[auth/login] SESSION_SECRET is missing or shorter than 32 characters."
    );
    return NextResponse.json(
      { error: "Session secret is not configured" },
      { status: 500 }
    );
  }

  const clientKey = getClientIp(request);
  const rateLimit = await checkRateLimit(clientKey);
  if (rateLimit.blocked) {
    return NextResponse.json(
      {
        error: "Too many failed attempts",
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const verification = verifyRegenteCredentials(body?.email, body?.pin);
  if (!verification.ok) {
    if (verification.reason === "misconfigured") {
      return NextResponse.json(
        { error: "Conductor credentials are not configured" },
        { status: 500 }
      );
    }

    if (verification.reason === "empty") {
      return NextResponse.json(
        { error: "Email and PIN are required" },
        { status: 400 }
      );
    }

    const updated = await recordFailedAttempt(clientKey);
    if (updated.blocked) {
      return NextResponse.json(
        {
          error: "Too many failed attempts",
          retryAfterSeconds: updated.retryAfterSeconds,
          remainingAttempts: 0,
        },
        {
          status: 429,
          headers: { "Retry-After": String(updated.retryAfterSeconds) },
        }
      );
    }

    return NextResponse.json(
      {
        error: "Invalid email or PIN",
        remainingAttempts: updated.remainingAttempts,
      },
      { status: 401 }
    );
  }

  await resetRateLimit(clientKey);

  const response = NextResponse.json(
    { authenticated: true, role: "conductor", mode: "conductor" },
    { status: 200 }
  );
  const session = await getIronSession<RegenteSessionData>(
    webCookies(request, response),
    buildRegenteSessionOptions(secret)
  );
  session.isConductor = true;
  session.role = "conductor";
  session.mode = "conductor";
  session.email = verification.email;
  session.authenticatedAt = Date.now();
  await session.save();

  return response;
}

