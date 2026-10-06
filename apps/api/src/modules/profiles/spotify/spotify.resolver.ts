import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import {
  ConnectedAccountsOutput,
  ConnectSpotifyInput,
  MySpotify,
  SearchSpotifyTracksInput,
  SetSpotifyAnthemInput,
  SpotifyConnectOutput,
  SpotifyTrackModel,
} from './dtos/spotify.dto';
import { SpotifyService } from './spotify.service';

/** PRO-160..166: connected accounts (Spotify only, PRO-170). */
@Resolver()
export class SpotifyResolver {
  constructor(private readonly spotify: SpotifyService) {}

  @MemberGuard()
  @Query(() => ConnectedAccountsOutput)
  async myConnectedAccounts(@CurrentUser() user: MemberPrincipal): Promise<ConnectedAccountsOutput> {
    return { spotify: await this.spotify.mySpotify(user.id) };
  }

  /** Authorize URL to open in a browser; the API's callback finishes the connection (PRO-160). */
  @MemberGuard()
  @Mutation(() => SpotifyConnectOutput)
  async connectSpotify(@CurrentUser() user: MemberPrincipal, @Args('input') input: ConnectSpotifyInput): Promise<SpotifyConnectOutput> {
    return { url: await this.spotify.connect(user.id, input.client) };
  }

  @MemberGuard()
  @Mutation(() => Boolean)
  disconnectSpotify(@CurrentUser() user: MemberPrincipal): Promise<boolean> {
    return this.spotify.disconnect(user.id);
  }

  /** PRO-162: anthem candidates. */
  @MemberGuard()
  @Query(() => [SpotifyTrackModel])
  spotifyTopTracks(@CurrentUser() user: MemberPrincipal): Promise<SpotifyTrackModel[]> {
    return this.spotify.topTracks(user.id);
  }

  @MemberGuard()
  @Query(() => [SpotifyTrackModel])
  searchSpotifyTracks(@CurrentUser() user: MemberPrincipal, @Args('input') input: SearchSpotifyTracksInput): Promise<SpotifyTrackModel[]> {
    return this.spotify.searchTracks(user.id, input.query);
  }

  @MemberGuard()
  @Mutation(() => MySpotify)
  setSpotifyAnthem(@CurrentUser() user: MemberPrincipal, @Args('input') input: SetSpotifyAnthemInput): Promise<MySpotify> {
    return this.spotify.setAnthem(user.id, input.trackId);
  }
}
