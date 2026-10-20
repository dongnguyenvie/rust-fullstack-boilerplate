import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { UpdateNotificationPreferencesInput } from './dtos/update-notification-preferences.input';
import { NotificationPreferencesOutput } from './dtos/notification-preferences.output';
import { RegisterPushTokenInput } from './dtos/register-push-token.input';
import { RegisterPushTokenOutput } from './dtos/register-push-token.output';
import { UnregisterPushTokenInput } from './dtos/unregister-push-token.input';
import { UnregisterPushTokenOutput } from './dtos/unregister-push-token.output';
import { UpdateNotificationPreferencesOutput } from './dtos/update-notification-preferences.output';
import { NotificationsService } from './notifications.service';

@Resolver()
export class NotificationsResolver {
  constructor(private readonly notifications: NotificationsService) {}

  /** NTF-7: after sign-in and once the OS permission is granted. */
  @MemberGuard()
  @Mutation(() => RegisterPushTokenOutput)
  async registerPushToken(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: RegisterPushTokenInput,
  ): Promise<RegisterPushTokenOutput> {
    return {
      ok: await this.notifications.registerPushToken(user.id, input.token, input.deviceId, input.platform),
    };
  }

  @MemberGuard()
  @Mutation(() => UnregisterPushTokenOutput)
  async unregisterPushToken(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UnregisterPushTokenInput,
  ): Promise<UnregisterPushTokenOutput> {
    return { ok: await this.notifications.unregisterPushToken(user.id, input.token) };
  }

  @MemberGuard()
  @Query(() => NotificationPreferencesOutput)
  async notificationPreferences(
    @CurrentUser() user: MemberPrincipal,
  ): Promise<NotificationPreferencesOutput> {
    return { preferences: await this.notifications.preferences(user.id) };
  }

  @MemberGuard()
  @Mutation(() => UpdateNotificationPreferencesOutput)
  async updateNotificationPreferences(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UpdateNotificationPreferencesInput,
  ): Promise<UpdateNotificationPreferencesOutput> {
    return { preferences: await this.notifications.updatePreferences(user.id, input) };
  }
}
