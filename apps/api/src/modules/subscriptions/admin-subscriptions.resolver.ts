import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { CreatePromoCodeInput, PromoCodeModel } from './promo/promo-code.dto';
import { PromoCodesService } from './promo/promo-codes.service';

/** Promo codes in the admin console. The member side is `SubscriptionsResolver`. */
@Resolver()
export class AdminSubscriptionsResolver {
  constructor(private readonly promoCodes: PromoCodesService) {}

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Query(() => [PromoCodeModel])
  adminPromoCodes() {
    return this.promoCodes.list();
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => PromoCodeModel)
  createPromoCode(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: CreatePromoCodeInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.promoCodes.create(user.id, input, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => PromoCodeModel)
  setPromoCodeActive(
    @CurrentUser() user: StaffPrincipal,
    @Args('id') id: string,
    @Args('active') active: boolean,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.promoCodes.setActive(user.id, id, active, meta);
  }
}
