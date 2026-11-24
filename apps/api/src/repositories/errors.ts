/**
 * Custom error classes and error inspection utilities for the repository and database layers.
 */

export class RepositoryError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "RepositoryError";
  }
}

export class DuplicateEmailError extends RepositoryError {
  constructor(
    message = "A candidate with this email already exists.",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "DuplicateEmailError";
  }
}

export class DuplicateSocialAccountError extends RepositoryError {
  constructor(
    message = "This social account is already linked to a candidate.",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "DuplicateSocialAccountError";
  }
}

export class DuplicateProfileError extends RepositoryError {
  constructor(
    message = "A candidate profile already exists for this user.",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "DuplicateProfileError";
  }
}

export class TransactionUnavailableError extends RepositoryError {
  constructor(
    message = "MongoDB multi-document transactions are unavailable on this deployment.",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "TransactionUnavailableError";
  }
}

/**
 * Checks whether an error is a MongoDB duplicate-key error (E11000).
 */
export function isDuplicateKeyError(error: unknown): boolean {
  if (typeof error === "object" && error !== null) {
    const err = error as { code?: number; codeName?: string; name?: string };
    return err.code === 11000 || err.codeName === "DuplicateKey";
  }
  return false;
}
