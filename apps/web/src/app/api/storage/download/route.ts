import { NextRequest, NextResponse } from "next/server";
import { requireConductorSession } from "@/lib/auth/regente";
import { storageDownloadController } from "@/server/di/storage.container";
import type { StorageProviderId } from "@/server/domain/entities/storage-provider.entity";

export async function GET(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  const path = request.nextUrl.searchParams.get("path");
  const provider = (request.nextUrl.searchParams.get("provider") ?? "dropbox") as StorageProviderId;
  const result = await storageDownloadController.handle(path, provider);

  if ("data" in result && result.data) {
    return new NextResponse(Buffer.from(result.data), {
      status: result.status,
      headers: {
        "Content-Type": "application/octet-stream",
      },
    });
  }

  return NextResponse.json(result.body, { status: result.status });
}
