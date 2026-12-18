import { DomainError } from "@/shared/domain/errors/domain.error";

export class RepositoryConflictError extends DomainError {
  readonly status = 409;

  constructor(message: string) {
    super(message);
    this.name = "RepositoryConflictError";
  }
}

export class RepositoryValidationError extends DomainError {
  readonly status = 400;

  constructor(message: string) {
    super(message);
    this.name = "RepositoryValidationError";
  }
}

export class RepositoryNotFoundError extends DomainError {
  readonly status = 404;

  constructor(message: string) {
    super(message);
    this.name = "RepositoryNotFoundError";
  }
}
