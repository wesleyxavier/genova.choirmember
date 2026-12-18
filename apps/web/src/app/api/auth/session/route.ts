import { NextResponse } from "next/server";
import { getAuthSession } from "@/server/auth/regente";

export async function GET(request: Request) {
  const session = await getAuthSession(request);
  return NextResponse.json(
    {
      authenticated: session.authenticated,
      role: session.role,
      mode: session.mode,
    },
    { status: 200 }
  );
}

