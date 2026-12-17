import { NextRequest, NextResponse } from "next/server";
import { requireConductorSession } from "@/lib/auth/regente";
import { storageListController } from "@/server/di/storage.container";
import type { StorageProviderId } from "@/server/domain/entities/storage-provider.entity";

export async function GET(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  const path = request.nextUrl.searchParams.get("path") ?? "";
  const provider = (request.nextUrl.searchParams.get("provider") ?? "dropbox") as StorageProviderId;
  const result = await storageListController.handle(path, provider);
  return NextResponse.json(result.body, { status: result.status });
}
