import { NextResponse } from "next/server";
import { storageProvidersController } from "@/server/di/storage.container";

export async function GET() {
  const result = storageProvidersController.handle();
  return NextResponse.json(result.body, { status: result.status });
}
