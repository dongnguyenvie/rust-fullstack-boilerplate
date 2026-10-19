import { isUniqueViolation } from './unique-violation.util';

describe('isUniqueViolation', () => {
  it("recognises Prisma's P2002", () => {
    expect(isUniqueViolation({ code: 'P2002' })).toBe(true);
  });

  it('recognises a DriverAdapterError wrapping SQLSTATE 23505', () => {
    expect(isUniqueViolation({ name: 'DriverAdapterError', cause: { code: '23505' } })).toBe(true);
    expect(isUniqueViolation({ name: 'DriverAdapterError', cause: { originalCode: '23505' } })).toBe(true);
  });

  it('recognises a raw pg 23505', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true);
  });

  it('does not treat an outage or another constraint as a duplicate', () => {
    expect(isUniqueViolation({ name: 'DriverAdapterError', cause: { code: '08006' } })).toBe(false);
    expect(isUniqueViolation({ code: 'P2025' })).toBe(false);
    expect(isUniqueViolation({ code: '23503' })).toBe(false);
    expect(isUniqueViolation(new Error('ECONNREFUSED'))).toBe(false);
  });

  it.each([null, undefined, 'P2002', 42])('is false for non-error values (%p)', (value) => {
    expect(isUniqueViolation(value)).toBe(false);
  });
});
