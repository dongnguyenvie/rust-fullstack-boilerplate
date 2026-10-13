import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AdminCreatePromoCodeInput } from './dtos/admin-create-promo-code.input';
import { AdminCreatePromoCodeOutput } from './dtos/admin-create-promo-code.output';
import { AdminPromoCodesOutput } from './dtos/admin-promo-codes.output';
import { AdminSetPromoCodeActiveInput } from './dtos/admin-set-promo-code-active.input';
import { AdminSetPromoCodeActiveOutput } from './dtos/admin-set-promo-code-active.output';
import { PromoCodesService } from './promo/promo-codes.service';

/** Promo codes in the admin console. The member side is `SubscriptionsResolver`. */
@Resolver()
export class AdminSubscriptionsResolver {
  constructor(private readonly promoCodes: PromoCodesService) {}

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Query(() => AdminPromoCodesOutput)
  async adminPromoCodes(): Promise<AdminPromoCodesOutput> {
    return { promoCodes: await this.promoCodes.list() };
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => AdminCreatePromoCodeOutput)
  async adminCreatePromoCode(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminCreatePromoCodeInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminCreatePromoCodeOutput> {
    return { promoCode: await this.promoCodes.create(user.id, input, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => AdminSetPromoCodeActiveOutput)
  async adminSetPromoCodeActive(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminSetPromoCodeActiveInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminSetPromoCodeActiveOutput> {
    return { promoCode: await this.promoCodes.setActive(user.id, input.id, input.active, meta) };
  }
}
