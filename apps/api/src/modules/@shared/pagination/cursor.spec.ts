import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';
import { decodeCursor, encodeCursor, tryDecodeCursor } from './cursor';

interface Keyset {
  id: string;
  createdAt: string;
}

const isKeyset = (value: Partial<Keyset>): value is Keyset =>
  typeof value.id === 'string' && typeof value.createdAt === 'string';

describe('encodeCursor / tryDecodeCursor', () => {
  it('ENG-61: round-trips a keyset payload', () => {
    const payload = { id: 'u1', createdAt: '2026-03-15T09:00:00.000Z' };
    expect(tryDecodeCursor<Keyset>(encodeCursor(payload))).toEqual(payload);
  });

  it('ENG-61: produces an opaque base64url string (no JSON, no padding, URL-safe)', () => {
    const cursor = encodeCursor({ id: '???>>>', n: 1 });
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(cursor).not.toContain('{');
  });

  it.each([null, undefined, ''])('returns null for a missing cursor (%p)', (raw) => {
    expect(tryDecodeCursor(raw)).toBeNull();
  });

  it('ENG-61: returns null for garbage instead of throwing', () => {
    expect(tryDecodeCursor('%%%not-a-cursor%%%')).toBeNull();
    expect(tryDecodeCursor(Buffer.from('{broken json').toString('base64url'))).toBeNull();
  });

  it('returns null when the payload is JSON but not an object', () => {
    expect(tryDecodeCursor(Buffer.from('42').toString('base64url'))).toBeNull();
    expect(tryDecodeCursor(Buffer.from('"text"').toString('base64url'))).toBeNull();
    expect(tryDecodeCursor(Buffer.from('null').toString('base64url'))).toBeNull();
  });
});

describe('decodeCursor', () => {
  it('ENG-61: returns the payload when it has the shape the list needs', () => {
    const payload = { id: 'u1', createdAt: '2026-03-15T09:00:00.000Z' };
    expect(decodeCursor<Keyset>(encodeCursor(payload), isKeyset)).toEqual(payload);
  });

  function decodeError(raw: string): DomainError {
    try {
      decodeCursor<Keyset>(raw, isKeyset);
    } catch (e) {
      return e as DomainError;
    }
    throw new Error('expected decodeCursor to throw');
  }

  it('ENG-61: throws INVALID_CURSOR (400 DomainError) for garbage', () => {
    const error = decodeError('garbage!!');
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe(ErrorCode.INVALID_CURSOR);
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
  });

  it('ENG-61: throws INVALID_CURSOR for a well-formed cursor of the wrong shape', () => {
    const error = decodeError(encodeCursor({ offset: 20 }));
    expect(error.code).toBe(ErrorCode.INVALID_CURSOR);
  });
});
