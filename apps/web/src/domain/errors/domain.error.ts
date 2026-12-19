export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class FileLimitError extends DomainError {
  constructor(message = "PDF must be at most 10 MB.") {
    super(message);
    this.name = "FileLimitError";
  }
}

export class ValidationError extends DomainError {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}
