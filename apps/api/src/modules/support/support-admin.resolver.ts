import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AdminCloseSupportRequestInput } from './dtos/admin-close-support-request.input';
import { AdminCloseSupportRequestOutput } from './dtos/admin-close-support-request.output';
import { AdminSupportRequestsInput } from './dtos/admin-support-requests.input';
import { AdminSupportRequestsOutput } from './dtos/admin-support-requests.output';
import { SupportService } from './support.service';

/** The support inbox in the admin console (APP-20). */
@Resolver()
export class AdminSupportResolver {
  constructor(private readonly support: SupportService) {}

  @PoliciesGuard({ permissions: [PermissionKey.SUPPORT_READ] })
  @Query(() => AdminSupportRequestsOutput)
  adminSupportRequests(@Args('input') input: AdminSupportRequestsInput): Promise<AdminSupportRequestsOutput> {
    return this.support.list(input);
  }

  @PoliciesGuard({ permissions: [PermissionKey.SUPPORT_REPLY] })
  @Mutation(() => AdminCloseSupportRequestOutput)
  async adminCloseSupportRequest(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminCloseSupportRequestInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminCloseSupportRequestOutput> {
    return { request: await this.support.close(user.id, input, meta) };
  }
}
