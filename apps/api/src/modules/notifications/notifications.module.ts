import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '@modules/@queue/core';
import { NotificationsProcessor } from '@modules/@queue/notifications/notifications.processor';
import { ChatsModule } from '../chats/chats.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { NotificationsCron } from './notifications.cron';
import { NotificationsResolver } from './notifications.resolver';
import { NotificationsService } from './notifications.service';
import { PushDeliveryService } from './push-delivery.service';

/**
 * Expo push for new match, new message and Super Like (notifications.md).
 * Listens to `match.created`, `message.sent` and `swipe.superLiked`, and to
 * sign-out and account events to drop tokens. The worker is
 * `@queue/notifications`.
 */
@Module({
  imports: [BullModule.registerQueue({ name: QUEUE_NAMES.notifications }), ChatsModule, ProfilesModule],
  providers: [NotificationsService, PushDeliveryService, NotificationsResolver, NotificationsCron, NotificationsProcessor],
  exports: [NotificationsService],
})
export class NotificationsModule {}
