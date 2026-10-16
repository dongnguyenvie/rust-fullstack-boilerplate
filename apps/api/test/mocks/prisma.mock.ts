import { mockDeep, mockReset, type DeepMockProxy } from 'jest-mock-extended';
import { PrismaService } from '@core/prisma/prisma.service';

export type PrismaMock = DeepMockProxy<PrismaService>;

/** Typed deep mock of `PrismaService`; `prisma.user.findUnique.mockResolvedValue(...)`. `$transaction(fn)` runs `fn` with the same mock. */
export function createPrismaMock(): PrismaMock {
  const prisma = mockDeep<PrismaService>();
  prisma.$transaction.mockImplementation(async (arg: unknown) =>
    typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as unknown[]),
  );
  return prisma;
}

export { mockReset };
