import { NextRequest, NextResponse } from "next/server";
import { requireConductorSession } from "@/server/auth/regente";
import { attachSongFileUseCase } from "@/server/di/files.container";
import { handleApiError } from "@/server/presentation/http/api-error";

function textField(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" && value !== "" ? value : undefined;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireConductorSession(request);
  if (authError) return authError;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart payload" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof Blob)) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    const song = await attachSongFileUseCase.execute({
      songId: id,
      type: textField(form, "type") ?? "",
      label: textField(form, "label") ?? "",
      voiceId: textField(form, "voiceId"),
      fileId: textField(form, "fileId"),
      replace: textField(form, "replace"),
      durationSec: Number(textField(form, "durationSec")),
      fileName: "name" in file && typeof file.name === "string" ? file.name : "",
      mimeType: file.type,
      content: new Uint8Array(await file.arrayBuffer()),
    });
    return NextResponse.json({ song }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
