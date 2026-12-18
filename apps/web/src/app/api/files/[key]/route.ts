import { NextRequest, NextResponse } from "next/server";
import { parseByteRange } from "@/shared/domain/services/http-range.service";
import { requireSession } from "@/server/auth/regente";
import { getSongFileUseCase } from "@/server/di/files.container";
import { SongFileAccessDeniedError } from "@/server/domain/errors/song-file.errors";
import { handleApiError } from "@/server/presentation/http/api-error";

/**
 * The conductor reads any stored file. Without a conductor session, only the
 * active files of songs that are active for choristers are served.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const auth = await requireSession(request);
  if (!auth.ok) return auth.response;

  try {
    const { key } = await context.params;
    const isConductor =
      auth.session.role === "conductor" && auth.session.mode === "conductor";
    const file = await getSongFileUseCase.execute(
      key,
      isConductor ? "conductor" : "chorister"
    );

    const headers: Record<string, string> = {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
    };

    const range = parseByteRange(request.headers.get("range"), file.size);
    if (range === "unsatisfiable") {
      return new NextResponse(null, {
        status: 416,
        headers: { ...headers, "Content-Range": `bytes */${file.size}` },
      });
    }
    if (range) {
      return new NextResponse(file.stream(range), {
        status: 206,
        headers: {
          ...headers,
          "Content-Length": String(range.end - range.start + 1),
          "Content-Range": `bytes ${range.start}-${range.end}/${file.size}`,
        },
      });
    }
    return new NextResponse(file.stream(), {
      status: 200,
      headers: { ...headers, "Content-Length": String(file.size) },
    });
  } catch (error) {
    // Same answer for a blocked file and for a key that does not exist.
    if (error instanceof SongFileAccessDeniedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return handleApiError(error);
  }
}
