import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import {
  CloseSupportRequestInput,
  SupportRequestConnection,
  SupportRequestModel,
  SupportRequestsFilterInput,
} from './dtos/support.dto';
import { SupportService } from './support.service';

/** The support inbox in the admin console (APP-20). */
@Resolver()
export class AdminSupportResolver {
  constructor(private readonly support: SupportService) {}

  @PoliciesGuard({ permissions: [PermissionKey.SUPPORT_READ] })
  @Query(() => SupportRequestConnection)
  supportRequests(@Args('filter', { nullable: true }) filter?: SupportRequestsFilterInput): Promise<SupportRequestConnection> {
    return this.support.list(filter ?? ({} as SupportRequestsFilterInput));
  }

  @PoliciesGuard({ permissions: [PermissionKey.SUPPORT_REPLY] })
  @Mutation(() => SupportRequestModel)
  closeSupportRequest(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: CloseSupportRequestInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SupportRequestModel> {
    return this.support.close(user.id, input, meta);
  }
}
