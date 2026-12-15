import { NextRequest, NextResponse } from "next/server";
import { storageDownloadController } from "@/server/di/storage.container";

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path");
  const result = await storageDownloadController.handle(path);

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
