import { BalanceReason, ConsumableKind, SubscriptionStore } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { createPrismaMock, createTestingModule, type PrismaMock } from '@test/index';
import { BalanceService } from './balance.service';

const USER = 'user-1';
const sum = (delta: number | null) => ({ _sum: { delta } }) as never;
const p2002 = () => new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });

describe('BalanceService', () => {
  let service: BalanceService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule([BalanceService], [{ token: PrismaService, useValue: prisma }]);
    service = module.get(BalanceService);
  });

  describe('balance', () => {
    it('SUB-43: is the sum of the ledger entries of the member and kind', async () => {
      prisma.balanceLedgerEntry.aggregate.mockResolvedValue(sum(7));
      await expect(service.balance(USER, ConsumableKind.SUPER_LIKES)).resolves.toBe(7);
      expect(prisma.balanceLedgerEntry.aggregate).toHaveBeenCalledWith({
        where: { userId: USER, kind: ConsumableKind.SUPER_LIKES },
        _sum: { delta: true },
      });
    });

    it('SUB-46: shows 0 when refunds took the ledger below zero', async () => {
      prisma.balanceLedgerEntry.aggregate.mockResolvedValue(sum(-3));
      await expect(service.balance(USER, ConsumableKind.BOOSTS)).resolves.toBe(0);
    });

    it('SUB-43: is 0 without entries', async () => {
      prisma.balanceLedgerEntry.aggregate.mockResolvedValue(sum(null));
      await expect(service.balance(USER, ConsumableKind.BOOSTS)).resolves.toBe(0);
    });

    it('SUB-43: reports both kinds', async () => {
      prisma.balanceLedgerEntry.aggregate.mockImplementation((async (args: {
        where: { kind: ConsumableKind };
      }) => sum(args.where.kind === ConsumableKind.SUPER_LIKES ? 15 : 2)) as never);
      await expect(service.balances(USER)).resolves.toEqual({
        [ConsumableKind.SUPER_LIKES]: 15,
        [ConsumableKind.BOOSTS]: 2,
      });
    });
  });

  it('SUB-43: finds the PURCHASE entry of a store transaction', async () => {
    const entry = { userId: USER, kind: ConsumableKind.BOOSTS, delta: 5, productId: 'hf_boosts_5' };
    prisma.balanceLedgerEntry.findUnique.mockResolvedValue(entry as never);
    await expect(service.findPurchase(SubscriptionStore.APP_STORE, 'tx-1')).resolves.toBe(entry);
    expect(prisma.balanceLedgerEntry.findUnique).toHaveBeenCalledWith({
      where: {
        reason_store_transactionId: {
          reason: BalanceReason.PURCHASE,
          store: SubscriptionStore.APP_STORE,
          transactionId: 'tx-1',
        },
      },
      select: { userId: true, kind: true, delta: true, productId: true },
    });
  });

  describe('credit and debit', () => {
    it('SUB-43: credits a purchase as a PURCHASE entry', async () => {
      await expect(
        service.credit(
          USER,
          ConsumableKind.SUPER_LIKES,
          15,
          SubscriptionStore.PLAY_STORE,
          'tok',
          'hf_super_likes_15',
        ),
      ).resolves.toBe(true);
      expect(prisma.balanceLedgerEntry.create).toHaveBeenCalledWith({
        data: {
          userId: USER,
          kind: ConsumableKind.SUPER_LIKES,
          reason: BalanceReason.PURCHASE,
          delta: 15,
          store: SubscriptionStore.PLAY_STORE,
          transactionId: 'tok',
          productId: 'hf_super_likes_15',
        },
      });
    });

    it('SUB-43: a replayed purchase (P2002) is not credited twice', async () => {
      prisma.balanceLedgerEntry.create.mockRejectedValue(p2002());
      await expect(
        service.credit(USER, ConsumableKind.BOOSTS, 1, SubscriptionStore.APP_STORE, 'tx', 'hf_boosts_1'),
      ).resolves.toBe(false);
    });

    it('SUB-43: any other insert failure propagates', async () => {
      prisma.balanceLedgerEntry.create.mockRejectedValue(new Error('db down'));
      await expect(
        service.credit(USER, ConsumableKind.BOOSTS, 1, SubscriptionStore.APP_STORE, 'tx', 'hf_boosts_1'),
      ).rejects.toThrow('db down');
    });

    it('SUB-46: a refund writes a REFUND entry of minus the quantity, once', async () => {
      await expect(
        service.debit(USER, ConsumableKind.BOOSTS, 5, SubscriptionStore.APP_STORE, 'tx', null),
      ).resolves.toBe(true);
      expect(prisma.balanceLedgerEntry.create).toHaveBeenCalledWith({
        data: {
          userId: USER,
          kind: ConsumableKind.BOOSTS,
          reason: BalanceReason.REFUND,
          delta: -5,
          store: SubscriptionStore.APP_STORE,
          transactionId: 'tx',
          productId: null,
        },
      });
      prisma.balanceLedgerEntry.create.mockRejectedValue(p2002());
      await expect(
        service.debit(USER, ConsumableKind.BOOSTS, 5, SubscriptionStore.APP_STORE, 'tx', null),
      ).resolves.toBe(false);
    });
  });

  describe('spend', () => {
    it('SUB-44: locks the member balance, then spends one credit as a SPEND entry', async () => {
      prisma.balanceLedgerEntry.aggregate.mockResolvedValue(sum(2));
      await expect(service.spend(USER, ConsumableKind.SUPER_LIKES, 'swipe-1')).resolves.toBe(true);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.$executeRaw.mock.calls[0]!.slice(1)).toEqual([
        `balance:${USER}:${ConsumableKind.SUPER_LIKES}`,
      ]);
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]!).toBeLessThan(
        prisma.balanceLedgerEntry.aggregate.mock.invocationCallOrder[0]!,
      );
      expect(prisma.balanceLedgerEntry.create).toHaveBeenCalledWith({
        data: {
          userId: USER,
          kind: ConsumableKind.SUPER_LIKES,
          reason: BalanceReason.SPEND,
          delta: -1,
          ref: 'swipe-1',
        },
      });
    });

    it.each([0, -2, null])('SUB-44: refuses with a ledger sum of %p', async (delta) => {
      prisma.balanceLedgerEntry.aggregate.mockResolvedValue(sum(delta));
      await expect(service.spend(USER, ConsumableKind.BOOSTS, 'boost-1')).resolves.toBe(false);
      expect(prisma.balanceLedgerEntry.create).not.toHaveBeenCalled();
    });

    it("SUB-44: spends inside the caller's transaction when one is passed", async () => {
      const tx = createPrismaMock();
      tx.balanceLedgerEntry.aggregate.mockResolvedValue(sum(1));
      await expect(service.spend(USER, ConsumableKind.BOOSTS, 'boost-1', tx as never)).resolves.toBe(true);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(tx.$executeRaw).toHaveBeenCalled();
      expect(tx.balanceLedgerEntry.create).toHaveBeenCalled();
    });
  });

  it('SUB-45: restore gives one credit back as a RESTORE entry', async () => {
    await service.restore(USER, ConsumableKind.SUPER_LIKES, 'swipe-1');
    expect(prisma.balanceLedgerEntry.create).toHaveBeenCalledWith({
      data: {
        userId: USER,
        kind: ConsumableKind.SUPER_LIKES,
        reason: BalanceReason.RESTORE,
        delta: 1,
        ref: 'swipe-1',
      },
    });
  });

  it('SUB-47 / ACC-61: purge removes every entry of the member', async () => {
    await service.purge(USER);
    expect(prisma.balanceLedgerEntry.deleteMany).toHaveBeenCalledWith({ where: { userId: USER } });
  });
});
