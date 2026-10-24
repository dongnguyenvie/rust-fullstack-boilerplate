import '@shared/enums/register-graphql-enums';

import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { CoreModule } from '@core/core.module';
import { AuthModule } from '@modules/auth/auth.module';
import { JobsModule } from '@jobs/jobs.module';
import { ProcessorsModule } from '@jobs/processors/processors.module';
import { GraphqlModule } from '@core/graphql/graphql.module';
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
import { ObservabilityModule } from '@core/observability/observability.module';
import { SafetyModule } from '@modules/safety/safety.module';
import { ModerationModule } from '@modules/moderation/moderation.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    CoreModule,
    // Not a leak: every module that owns user data subscribes to USER_EVENTS.purged (erasure fan-out, 15 handlers),
    // above eventemitter2's default of 10. Keep the limit finite so a real per-request leak still warns.
    EventEmitterModule.forRoot({ maxListeners: 30 }),
    ObservabilityModule,
    AuthModule,
    JobsModule,
    GraphqlModule,
    // Feature modules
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
    // ENG-487: every worker and schedule; imported here once.
    ProcessorsModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
