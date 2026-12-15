import { NextRequest, NextResponse } from "next/server";
import { storageListController } from "@/server/di/storage.container";

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path") ?? "";
  const result = await storageListController.handle(path);
  return NextResponse.json(result.body, { status: result.status });
}
