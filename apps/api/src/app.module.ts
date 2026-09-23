import './modules/@shared/enums/register-graphql-enums';

import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { CoreModule } from './modules/@core/core.module';
import { AuthModule } from './modules/auth/auth.module';
import { QueueModule } from './modules/@queue/queue.module';
import { GraphqlModule } from './modules/@core/graphql/graphql.module';
import { RoleModule } from './modules/role/role.module';
import { SeedModule } from './modules/@core/seed/seed.module';
import { TwoFactorModule } from './modules/two-factor/two-factor.module';
import { AdminModule } from './modules/admin/admin.module';
import { FilesModule } from './modules/files/files.module';
import { PhotosModule } from './modules/photos/photos.module';
import { AppConfigModule } from './modules/app-config/app-config.module';
import { SupportModule } from './modules/support/support.module';
import { UsersModule } from './modules/users/users.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { SwipesModule } from './modules/swipes/swipes.module';
import { MatchesModule } from './modules/matches/matches.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { ChatsModule } from './modules/chats/chats.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ObservabilityModule } from './modules/@core/observability/observability.module';
import { SafetyModule } from './modules/safety/safety.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    CoreModule,
    EventEmitterModule.forRoot(),
    ObservabilityModule,
    AuthModule,
    QueueModule,
    GraphqlModule,
    // Feature modules
    RoleModule,
    SeedModule,
    TwoFactorModule,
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
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
