import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PhotosModule } from '@modules/photos';
import { SubscriptionsModule } from '@modules/subscriptions';
import { PassportModule } from '@modules/users';
import { ProfilesResolver } from './profiles.resolver';
import { ProfilesService } from './profiles.service';
import { MyProfileService } from './services/my-profile.service';
import { SPOTIFY_API, SpotifyWebApi, StubSpotifyApi } from './spotify/spotify.api';
import { SpotifyController } from './spotify/spotify.controller';
import { SpotifyResolver } from './spotify/spotify.resolver';
import { SpotifyService } from './spotify/spotify.service';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 50;

/**
 * Profile fields, discovery settings, pause and the public profile view.
 * `BLOCK_CHECKER` is bound by the safety module (global, ENG-473).
 * `ENTITLEMENT_SERVICE` (subscriptions) gates hide age / distance (DIS-85..87).
 * `PassportService` (users) moves passporting members for distances (DIS-113, DIS-114).
 * Spotify (PRO-160..167) uses the Web API when `SPOTIFY_CLIENT_ID` is set, else a stub.
 */
@Module({
  imports: [PhotosModule, SubscriptionsModule, PassportModule],
  controllers: [SpotifyController],
  providers: [
    ProfilesService,
    MyProfileService,
    ProfilesResolver,
    SpotifyWebApi,
    StubSpotifyApi,
    {
      provide: SPOTIFY_API,
      inject: [ConfigService, SpotifyWebApi, StubSpotifyApi],
      useFactory: (config: ConfigService, web: SpotifyWebApi, stub: StubSpotifyApi) =>
        config.get<string>('spotify.clientId') ? web : stub,
    },
    SpotifyService,
    SpotifyResolver,
  ],
  exports: [ProfilesService, SpotifyService],
})
export class ProfilesModule {}
