import { Injectable } from '@nestjs/common';
import { EntitlementSource, SubscriptionTier, SubscriptionErrorCode } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import { CodeAttemptsService } from '../services/code-attempts.service';
import { EntitlementGrantsService } from '../services/entitlement-grants.service';
import { SubscriptionEntitlementService } from '../entitlements';
import { SubscriptionError } from '../subscriptions.errors';
import type { AdminCreatePromoCodeInput } from '../dtos/admin-create-promo-code.input';
import { PromoCodeModel } from '../dtos/promo-code.dto';

const normalise = (code: string) => code.trim().toUpperCase();

/** SUB-28..30: server promo codes. */
@Injectable()
export class PromoCodesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attempts: CodeAttemptsService,
    private readonly grants: EntitlementGrantsService,
    private readonly entitlements: SubscriptionEntitlementService,
    private readonly audit: AdminAuditService,
  ) {}

  /** SUB-29. The caller then reads `mySubscription`. */
  redeem(userId: string, rawCode: string): Promise<void> {
    return this.attempts.guard(userId, () => this.redeemOnce(userId, normalise(rawCode)));
  }

  private async redeemOnce(userId: string, code: string): Promise<void> {
    const now = new Date();
    const promo = await this.prisma.promoCode.findUnique({ where: { code } });
    if (
      !promo ||
      !promo.isActive ||
      (promo.expiresAt && promo.expiresAt <= now) ||
      (promo.maxRedemptions !== null && promo.redeemedCount >= promo.maxRedemptions)
    ) {
      throw new SubscriptionError(SubscriptionErrorCode.PROMO_CODE_INVALID);
    }
    const before = await this.entitlements.planFromDatabase(userId);
    try {
      await this.prisma.$transaction(async (tx) => {
        // The conditional update keeps `maxRedemptions` exact under concurrent redemptions.
        const taken = await tx.promoCode.updateMany({
          where: {
            id: promo.id,
            isActive: true,
            ...(promo.maxRedemptions !== null ? { redeemedCount: { lt: promo.maxRedemptions } } : {}),
          },
          data: { redeemedCount: { increment: 1 } },
        });
        if (!taken.count) throw new SubscriptionError(SubscriptionErrorCode.PROMO_CODE_INVALID);
        const entitlementId = await this.grants.grant(
          userId,
          promo.plan as SubscriptionTier,
          promo.durationDays,
          EntitlementSource.PROMO,
          tx,
        );
        await tx.promoRedemption.create({ data: { promoCodeId: promo.id, userId, entitlementId } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new SubscriptionError(SubscriptionErrorCode.PROMO_CODE_ALREADY_REDEEMED);
      }
      throw error;
    }
    await this.grants.announce(userId, before);
  }

  async list(): Promise<PromoCodeModel[]> {
    const rows = await this.prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
    return rows.map(toOutput);
  }

  async create(actorId: string, input: AdminCreatePromoCodeInput, meta: ClientMeta): Promise<PromoCodeModel> {
    const code = normalise(input.code);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.promoCode.create({
          data: {
            code,
            plan: input.plan,
            durationDays: input.durationDays,
            maxRedemptions: input.maxRedemptions ?? null,
            expiresAt: input.expiresAt ?? null,
            note: input.note ?? null,
            createdById: actorId,
          },
        });
        await this.audit.record(
          {
            actorId,
            action: AdminAuditAction.PROMO_CODE_CREATE,
            entityType: AdminAuditEntity.PROMO_CODE,
            entityId: created.id,
            after: {
              code,
              plan: input.plan,
              durationDays: input.durationDays,
              maxRedemptions: input.maxRedemptions ?? null,
            },
            actorIp: meta.ip,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return created;
      });
      return toOutput(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new SubscriptionError(SubscriptionErrorCode.PROMO_CODE_INVALID);
      }
      throw error;
    }
  }

  async setActive(actorId: string, id: string, active: boolean, meta: ClientMeta): Promise<PromoCodeModel> {
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.promoCode.update({ where: { id }, data: { isActive: active } });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.PROMO_CODE_SET_ACTIVE,
          entityType: AdminAuditEntity.PROMO_CODE,
          entityId: id,
          after: { active },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return updated;
    });
    return toOutput(row);
  }
}

function toOutput(row: Prisma.PromoCodeGetPayload<object>): PromoCodeModel {
  return {
    id: row.id,
    code: row.code,
    plan: row.plan as SubscriptionTier,
    durationDays: row.durationDays,
    maxRedemptions: row.maxRedemptions,
    redeemedCount: row.redeemedCount,
    expiresAt: row.expiresAt,
    active: row.isActive,
    note: row.note,
    createdAt: row.createdAt,
  };
}
