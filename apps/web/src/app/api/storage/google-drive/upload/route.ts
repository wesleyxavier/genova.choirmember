import { NextRequest, NextResponse } from "next/server";
import { requireConductorSession } from "@/lib/auth/regente";
import { googleDriveUploadController } from "@/server/di/storage.container";

export async function POST(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  const formData = await request.formData();
  const path = formData.get("path")?.toString();
  const file = formData.get("file");

  const content =
    file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : undefined;

  const result = await googleDriveUploadController.handle({ path, content });
  return NextResponse.json(result.body, { status: result.status });
}
