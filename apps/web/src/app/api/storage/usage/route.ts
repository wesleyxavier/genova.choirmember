import { NextRequest, NextResponse } from "next/server";
import { requireConductorSession } from "@/server/auth/regente";
import { storageUsage } from "@/server/di/files.container";
import { handleApiError } from "@/server/presentation/http/api-error";

export async function GET(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  try {
    return NextResponse.json({ totalBytes: await storageUsage.totalBytes() }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
