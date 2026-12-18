import { NextResponse } from "next/server";
import { getIronSession, webCookies } from "iron-session";
import {
  buildRegenteSessionOptions,
  getAuthSession,
  getSessionSecret,
  type RegenteSessionData,
} from "@/server/auth/regente";

export async function POST(request: Request) {
  const auth = await getAuthSession(request);
  if (!auth.authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (auth.role !== "conductor") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { mode?: unknown } | null = null;
  try {
    body = (await request.json()) as { mode?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (body?.mode !== "conductor" && body?.mode !== "chorister") {
    return NextResponse.json(
      { error: "Mode must be 'conductor' or 'chorister'" },
      { status: 400 }
    );
  }

  const secret = getSessionSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "Session secret is not configured" },
      { status: 500 }
    );
  }

  const response = NextResponse.json(
    { authenticated: true, role: auth.role, mode: body.mode },
    { status: 200 }
  );
  const session = await getIronSession<RegenteSessionData>(
    webCookies(request, response),
    buildRegenteSessionOptions(secret)
  );
  session.role = auth.role;
  session.mode = body.mode;
  session.isConductor = body.mode === "conductor";
  session.email = auth.email;
  session.authenticatedAt = session.authenticatedAt ?? Date.now();
  await session.save();

  return response;
}

