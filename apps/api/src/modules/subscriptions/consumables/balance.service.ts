import { Injectable } from '@nestjs/common';
import { BalanceReason, ConsumableKind, type SubscriptionStore } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';

type Db = Prisma.TransactionClient | PrismaService;

export interface PurchaseEntry {
  userId: string;
  kind: ConsumableKind;
  delta: number;
  productId: string | null;
}

/**
 * SUB-43..47: purchased Super Likes and Boosts as an append-only ledger. The balance is the
 * sum of the entries; purchases and refunds are unique per store transaction, so replays and
 * repeated notifications write once. Spending locks the member's balance (SUB-44).
 */
@Injectable()
export class BalanceService {
  constructor(private readonly prisma: PrismaService) {}

  async balance(userId: string, kind: ConsumableKind, db: Db = this.prisma): Promise<number> {
    const sum = await db.balanceLedgerEntry.aggregate({ where: { userId, kind }, _sum: { delta: true } });
    return Math.max(0, sum._sum.delta ?? 0);
  }

  async balances(userId: string): Promise<Record<ConsumableKind, number>> {
    const [superLikes, boosts] = await Promise.all([
      this.balance(userId, ConsumableKind.SUPER_LIKES),
      this.balance(userId, ConsumableKind.BOOSTS),
    ]);
    return { [ConsumableKind.SUPER_LIKES]: superLikes, [ConsumableKind.BOOSTS]: boosts };
  }

  /** The `PURCHASE` entry of a store transaction, if it was credited. */
  findPurchase(store: SubscriptionStore, transactionId: string): Promise<PurchaseEntry | null> {
    return this.prisma.balanceLedgerEntry.findUnique({
      where: { reason_store_transactionId: { reason: BalanceReason.PURCHASE, store, transactionId } },
      select: { userId: true, kind: true, delta: true, productId: true },
    }) as Promise<PurchaseEntry | null>;
  }

  /** SUB-43: credits a purchase once. Returns false when it was already credited. */
  credit(
    userId: string,
    kind: ConsumableKind,
    quantity: number,
    store: SubscriptionStore,
    transactionId: string,
    productId: string,
  ) {
    return this.insertOnce({
      userId,
      kind,
      reason: BalanceReason.PURCHASE,
      delta: quantity,
      store,
      transactionId,
      productId,
    });
  }

  /** SUB-46: takes a refunded purchase off once; the balance may go below zero. */
  debit(
    userId: string,
    kind: ConsumableKind,
    quantity: number,
    store: SubscriptionStore,
    transactionId: string,
    productId: string | null,
  ) {
    return this.insertOnce({
      userId,
      kind,
      reason: BalanceReason.REFUND,
      delta: -quantity,
      store,
      transactionId,
      productId,
    });
  }

  /** SUB-44: spends one purchased credit. False when none is left. Pass `tx` to spend inside a caller's transaction. */
  async spend(
    userId: string,
    kind: ConsumableKind,
    ref: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (!tx) return this.prisma.$transaction((inner) => this.spend(userId, kind, ref, inner));
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`balance:${userId}:${kind}`}))`;
    const sum = await tx.balanceLedgerEntry.aggregate({ where: { userId, kind }, _sum: { delta: true } });
    if ((sum._sum.delta ?? 0) <= 0) return false;
    await tx.balanceLedgerEntry.create({
      data: { userId, kind, reason: BalanceReason.SPEND, delta: -1, ref },
    });
    return true;
  }

  /** SUB-45: gives a spent credit back (rewind, failed insert). */
  async restore(userId: string, kind: ConsumableKind, ref: string): Promise<void> {
    await this.prisma.balanceLedgerEntry.create({
      data: { userId, kind, reason: BalanceReason.RESTORE, delta: 1, ref },
    });
  }

  /** ACC-61 */
  async purge(userId: string): Promise<void> {
    await this.prisma.balanceLedgerEntry.deleteMany({ where: { userId } });
  }

  private async insertOnce(data: Prisma.BalanceLedgerEntryUncheckedCreateInput): Promise<boolean> {
    try {
      await this.prisma.balanceLedgerEntry.create({ data });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false;
      throw error;
    }
  }
}
