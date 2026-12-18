import { DomainError } from "@/shared/domain/errors/domain.error";

export class SongNotFoundError extends DomainError {
  constructor(songId: string) {
    super(`Song not found: ${songId}`);
    this.name = "SongNotFoundError";
  }
}

export class StoredFileNotFoundError extends DomainError {
  constructor() {
    super("File not found");
    this.name = "StoredFileNotFoundError";
  }
}

export class InvalidSongFileError extends DomainError {
  constructor(message: string) {
    super(message);
    this.name = "InvalidSongFileError";
  }
}

export class SongFileAccessDeniedError extends Error {
  constructor() {
    super("File is not available to choristers");
    this.name = "SongFileAccessDeniedError";
  }
}
