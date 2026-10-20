import { PrismaService } from '@core/prisma/prisma.service';
import { createPrismaMock, createTestingModule, type PrismaMock } from '@test/index';
import { SafetyBlockChecker } from './safety-block.checker';

describe('SafetyBlockChecker', () => {
  let checker: SafetyBlockChecker;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [SafetyBlockChecker],
      [{ token: PrismaService, useValue: prisma }],
    );
    checker = module.get(SafetyBlockChecker);
  });

  it('returns members blocked in either direction, in one query (P2.1, SAF-2)', async () => {
    prisma.block.findMany.mockResolvedValue([
      { blockerId: 'v', blockedId: 'a' },
      { blockerId: 'b', blockedId: 'v' },
    ] as never);
    await expect(checker.blockedAmong('v', ['a', 'b', 'c', 'a', 'v'])).resolves.toEqual(new Set(['a', 'b']));
    expect(prisma.block.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.block.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { blockerId: 'v', blockedId: { in: ['a', 'b', 'c'] } },
          { blockedId: 'v', blockerId: { in: ['a', 'b', 'c'] } },
        ],
      },
      select: { blockerId: true, blockedId: true },
    });
  });

  it('skips the query when only the viewer is asked about', async () => {
    await expect(checker.blockedAmong('v', ['v'])).resolves.toEqual(new Set());
    expect(prisma.block.findMany).not.toHaveBeenCalled();
  });

  it('blockedIds lists everyone on the other side once (SAF-2)', async () => {
    prisma.block.findMany.mockResolvedValue([
      { blockerId: 'u', blockedId: 'a' },
      { blockerId: 'a', blockedId: 'u' },
      { blockerId: 'b', blockedId: 'u' },
    ] as never);
    await expect(checker.blockedIds('u')).resolves.toEqual(['a', 'b']);
  });

  it('isBlockedEitherWay answers for one pair (SAF-2)', async () => {
    prisma.block.findMany
      .mockResolvedValueOnce([{ blockerId: 'b', blockedId: 'a' }] as never)
      .mockResolvedValueOnce([]);
    await expect(checker.isBlockedEitherWay('a', 'b')).resolves.toBe(true);
    await expect(checker.isBlockedEitherWay('a', 'c')).resolves.toBe(false);
  });
});
