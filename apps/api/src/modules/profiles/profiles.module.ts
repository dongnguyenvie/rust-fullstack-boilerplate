import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PhotosModule } from '@modules/photos/photos.module';
import { SafetyBlockChecker } from '@modules/safety/safety-block.checker';
import { SubscriptionsModule } from '@modules/subscriptions/subscriptions.module';
import { PassportModule } from '@modules/users/passport/passport.module';
import { BLOCK_CHECKER } from './block.checker';
import { ProfilesResolver } from './profiles.resolver';
import { ProfilesService } from './profiles.service';
import { SPOTIFY_API, SpotifyWebApi, StubSpotifyApi } from './spotify/spotify.api';
import { SpotifyController } from './spotify/spotify.controller';
import { SpotifyResolver } from './spotify/spotify.resolver';
import { SpotifyService } from './spotify/spotify.service';
import { SpotifyCron } from './spotify/spotify.cron';

/**
 * Profile fields, discovery settings, pause and the public profile view.
 * `BLOCK_CHECKER` is the safety module's `SafetyBlockChecker` (Prisma only, so no module import).
 * `ENTITLEMENT_SERVICE` (subscriptions) gates hide age / distance (DIS-85..87).
 * `PassportService` (users) moves passporting members for distances (DIS-113, DIS-114).
 * Spotify (PRO-160..167) uses the Web API when `SPOTIFY_CLIENT_ID` is set, else a stub.
 */
@Module({
  imports: [PhotosModule, SubscriptionsModule, PassportModule],
  controllers: [SpotifyController],
  providers: [
    ProfilesService,
    ProfilesResolver,
    { provide: BLOCK_CHECKER, useClass: SafetyBlockChecker },
    SpotifyWebApi,
    StubSpotifyApi,
    {
      provide: SPOTIFY_API,
      inject: [ConfigService, SpotifyWebApi, StubSpotifyApi],
      useFactory: (config: ConfigService, web: SpotifyWebApi, stub: StubSpotifyApi) =>
        config.get<string>('spotify.clientId') ? web : stub,
    },
    SpotifyService,
    SpotifyCron,
    SpotifyResolver,
  ],
  exports: [ProfilesService, BLOCK_CHECKER],
})
export class ProfilesModule {}
