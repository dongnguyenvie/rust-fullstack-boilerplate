import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { DevicePlatform } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { NotificationPreferences, UpdateNotificationPreferencesInput } from './dtos/notification.dto';
import { NotificationsService } from './notifications.service';

@Resolver()
export class NotificationsResolver {
  constructor(private readonly notifications: NotificationsService) {}

  /** NTF-7: after sign-in and once the OS permission is granted. */
  @MemberGuard()
  @Mutation(() => Boolean)
  registerPushToken(
    @CurrentUser() user: MemberPrincipal,
    @Args('token') token: string,
    @Args('deviceId') deviceId: string,
    @Args('platform', { type: () => DevicePlatform }) platform: DevicePlatform,
  ) {
    return this.notifications.registerPushToken(user.id, token, deviceId, platform);
  }

  @MemberGuard()
  @Mutation(() => Boolean)
  unregisterPushToken(@CurrentUser() user: MemberPrincipal, @Args('token') token: string) {
    return this.notifications.unregisterPushToken(user.id, token);
  }

  @MemberGuard()
  @Query(() => NotificationPreferences)
  notificationPreferences(@CurrentUser() user: MemberPrincipal) {
    return this.notifications.preferences(user.id);
  }

  @MemberGuard()
  @Mutation(() => NotificationPreferences)
  updateNotificationPreferences(@CurrentUser() user: MemberPrincipal, @Args('input') input: UpdateNotificationPreferencesInput) {
    return this.notifications.updatePreferences(user.id, input);
  }
}
