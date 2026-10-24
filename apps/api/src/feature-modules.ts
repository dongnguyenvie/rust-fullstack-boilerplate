import { EventEmitterModule } from '@nestjs/event-emitter';
import { CoreModule } from '@core/core.module';
import { ObservabilityModule } from '@core/observability/observability.module';
import { JobsModule } from '@jobs/jobs.module';
import { AuthModule } from '@modules/auth/auth.module';
import { AdminModule } from '@modules/admin/admin.module';
import { FilesModule } from '@modules/files/files.module';
import { PhotosModule } from '@modules/photos/photos.module';
import { AppConfigModule } from '@modules/app-config/app-config.module';
import { SupportModule } from '@modules/support/support.module';
import { UsersModule } from '@modules/users/users.module';
import { ProfilesModule } from '@modules/profiles/profiles.module';
import { DiscoveryModule } from '@modules/discovery/discovery.module';
import { SwipesModule } from '@modules/swipes/swipes.module';
import { MatchesModule } from '@modules/matches/matches.module';
import { SubscriptionsModule } from '@modules/subscriptions/subscriptions.module';
import { ChatsModule } from '@modules/chats/chats.module';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { SafetyModule } from '@modules/safety/safety.module';
import { ModerationModule } from '@modules/moderation/moderation.module';

/**
 * Infrastructure both composition roots boot: the API (`AppModule`) and the worker (`WorkerModule`, ENG-488).
 */
export const BASE_MODULES = [
  CoreModule,
  // Not a leak: every module that owns user data subscribes to USER_EVENTS.purged (erasure fan-out, 15 handlers),
  // above eventemitter2's default of 10. Keep the limit finite so a real per-request leak still warns.
  EventEmitterModule.forRoot({ maxListeners: 30 }),
  ObservabilityModule,
  AuthModule,
  JobsModule,
];

/**
 * Every domain module. The worker boots them all, not only those a handler calls: a job emits events
 * (an account purge emits USER_EVENTS.purged) whose listeners live across every module that owns data.
 */
export const FEATURE_MODULES = [
  FilesModule,
  PhotosModule,
  UsersModule,
  ProfilesModule,
  DiscoveryModule,
  SwipesModule,
  MatchesModule,
  SubscriptionsModule,
  ChatsModule,
  NotificationsModule,
  SafetyModule,
  ModerationModule,
  AdminModule,
  AppConfigModule,
  SupportModule,
];
