import { NextResponse } from "next/server";
import { getIronSession, webCookies } from "iron-session";
import {
  buildRegenteSessionOptions,
  checkRateLimit,
  getClientIp,
  getSessionSecret,
  isConductorAuthenticated,
  recordFailedAttempt,
  type RegenteSessionData,
  resetRateLimit,
  verifyRegentePin,
} from "@/lib/auth/regente";

export async function GET(request: Request) {
  const authenticated = await isConductorAuthenticated(request);
  return NextResponse.json({ authenticated }, { status: 200 });
}

export async function POST(request: Request) {
  let body: { pin?: unknown } | null = null;
  try {
    body = (await request.json()) as { pin?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const secret = getSessionSecret();
  if (!secret) {
    console.error(
      "[auth/pin] SESSION_SECRET is missing or shorter than 32 characters."
    );
    return NextResponse.json(
      { error: "Session secret is not configured" },
      { status: 500 }
    );
  }

  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(ip);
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

  const verification = verifyRegentePin(body?.pin);
  if (!verification.ok) {
    if (verification.reason === "misconfigured") {
      return NextResponse.json(
        { error: "Conductor PIN is not configured" },
        { status: 500 }
      );
    }

    if (verification.reason === "empty") {
      return NextResponse.json({ error: "PIN is required" }, { status: 400 });
    }

    const updated = await recordFailedAttempt(ip);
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
        error: "Invalid PIN",
        remainingAttempts: updated.remainingAttempts,
      },
      { status: 401 }
    );
  }

  await resetRateLimit(ip);

  const response = NextResponse.json({ authenticated: true }, { status: 200 });
  const session = await getIronSession<RegenteSessionData>(
    webCookies(request, response),
    buildRegenteSessionOptions(secret)
  );
  session.isConductor = true;
  session.authenticatedAt = Date.now();
  await session.save();

  return response;
}
