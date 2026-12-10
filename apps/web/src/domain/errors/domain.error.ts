export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class ArquivoLimiteError extends DomainError {
  constructor(message = "PDF deve ter no máximo 10 MB.") {
    super(message);
    this.name = "ArquivoLimiteError";
  }
}

export class ValidacaoError extends DomainError {
  constructor(message: string) {
    super(message);
    this.name = "ValidacaoError";
  }
}
