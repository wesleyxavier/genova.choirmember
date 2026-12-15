import { NextRequest, NextResponse } from "next/server";
import { storageListController } from "@/server/di/storage.container";
import type { StorageProviderId } from "@/server/domain/entities/storage-provider.entity";

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path") ?? "";
  const provider = (request.nextUrl.searchParams.get("provider") ?? "dropbox") as StorageProviderId;
  const result = await storageListController.handle(path, provider);
  return NextResponse.json(result.body, { status: result.status });
}
