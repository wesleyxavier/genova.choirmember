import { NextRequest, NextResponse } from "next/server";
import { storageDownloadController } from "@/server/di/storage.container";
import type { StorageProviderId } from "@/server/domain/entities/storage-provider.entity";

export async function GET(request: NextRequest) {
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
