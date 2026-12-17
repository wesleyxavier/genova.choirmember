import { NextRequest, NextResponse } from "next/server";
import { requireConductorSession } from "@/lib/auth/regente";
import { DEFAULT_CHOIR_ID } from "@/server/infrastructure/db/mongodb-choir.repository";
import { MongoDriveConnectionRepository } from "@/server/infrastructure/db/mongodb-drive-connection.repository";
import { handleApiError } from "@/server/presentation/http/api-error";

const KIT_FOLDER_NAME = "Kit de Ensaio";
const driveConnectionRepository = new MongoDriveConnectionRepository();

export async function GET(request: NextRequest) {
  try {
    const choirId =
      request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;
    const connection = await driveConnectionRepository.findByChoirAndProvider(
      choirId,
      "google-drive"
    );

    return NextResponse.json(
      {
        connected: Boolean(connection),
        accountEmail: connection?.accountEmail ?? null,
        folderName: KIT_FOLDER_NAME,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  try {
    const choirId =
      request.nextUrl.searchParams.get("choirId")?.trim() || DEFAULT_CHOIR_ID;
    await driveConnectionRepository.deleteByChoirAndProvider(
      choirId,
      "google-drive"
    );

    return NextResponse.json(
      {
        connected: false,
        accountEmail: null,
        folderName: KIT_FOLDER_NAME,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
