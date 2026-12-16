import { NextRequest, NextResponse } from "next/server";
import { createFolderController } from "@/server/di/storage.container";
import type { StorageProviderId } from "@/server/domain/entities/storage-provider.entity";

export async function POST(request: NextRequest) {
  let body: { provider?: StorageProviderId; path?: string } = {};
  try {
    body = (await request.json()) as { provider?: StorageProviderId; path?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const provider = (body.provider ?? "dropbox") as StorageProviderId;
  const result = await createFolderController.handle(body.path, provider);
  return NextResponse.json(result.body, { status: result.status });
}
