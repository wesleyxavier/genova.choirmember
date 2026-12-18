import { NextResponse } from "next/server";
import {
  InvalidSongFileError,
  SongNotFoundError,
  StoredFileNotFoundError,
} from "@/server/domain/errors/song-file.errors";
import {
  RepositoryConflictError,
  RepositoryNotFoundError,
  RepositoryValidationError,
} from "@/server/infrastructure/db/repository.errors";

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof InvalidSongFileError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof SongNotFoundError || error instanceof StoredFileNotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof RepositoryValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof RepositoryNotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof RepositoryConflictError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  return NextResponse.json(
    { error: error instanceof Error ? error.message : "Internal server error" },
    { status: 500 }
  );
}
