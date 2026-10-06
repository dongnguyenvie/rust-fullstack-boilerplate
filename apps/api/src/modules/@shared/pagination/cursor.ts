import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

/** Opaque cursor: the keyset (or offset) payload as base64url JSON. Clients never parse it. */
export function encodeCursor(payload: object): string {
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

/** Returns null for a missing or malformed cursor, for lists that deliberately restart instead of failing. */
export function tryDecodeCursor<T extends object>(raw: string | null | undefined): Partial<T> | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    return typeof value === 'object' && value !== null ? (value as Partial<T>) : null;
  } catch {
    return null;
  }
}

/** Reads a cursor or throws `INVALID_CURSOR`; `isValid` narrows the payload to the shape the list needs. */
export function decodeCursor<T extends object>(raw: string, isValid: (value: Partial<T>) => value is T): T {
  const value = tryDecodeCursor<T>(raw);
  if (!value || !isValid(value)) {
    throw new DomainError(ErrorCode.INVALID_CURSOR, HttpStatus.BAD_REQUEST);
  }
  return value;
}
