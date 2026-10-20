import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { ConnectSpotifyInput, SearchSpotifyTracksInput, SetSpotifyAnthemInput } from './dtos/spotify.dto';
import { ConnectSpotifyOutput } from './dtos/connect-spotify.output';
import { DisconnectSpotifyOutput } from './dtos/disconnect-spotify.output';
import { MyConnectedAccountsOutput } from './dtos/my-connected-accounts.output';
import { SearchSpotifyTracksOutput } from './dtos/search-spotify-tracks.output';
import { SetSpotifyAnthemOutput } from './dtos/set-spotify-anthem.output';
import { SpotifyTopTracksOutput } from './dtos/spotify-top-tracks.output';
import { SpotifyService } from './spotify.service';

/** PRO-160..166: connected accounts (Spotify only, PRO-170). */
@Resolver()
export class SpotifyResolver {
  constructor(private readonly spotify: SpotifyService) {}

  @MemberGuard()
  @Query(() => MyConnectedAccountsOutput)
  async myConnectedAccounts(@CurrentUser() user: MemberPrincipal): Promise<MyConnectedAccountsOutput> {
    return { spotify: await this.spotify.mySpotify(user.id) };
  }

  /** Authorize URL to open in a browser; the API's callback finishes the connection (PRO-160). */
  @MemberGuard()
  @Mutation(() => ConnectSpotifyOutput)
  async connectSpotify(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ConnectSpotifyInput,
  ): Promise<ConnectSpotifyOutput> {
    return { url: await this.spotify.connect(user.id, input.client) };
  }

  @MemberGuard()
  @Mutation(() => DisconnectSpotifyOutput)
  async disconnectSpotify(@CurrentUser() user: MemberPrincipal): Promise<DisconnectSpotifyOutput> {
    return { ok: await this.spotify.disconnect(user.id) };
  }

  /** PRO-162: anthem candidates. */
  @MemberGuard()
  @Query(() => SpotifyTopTracksOutput)
  async spotifyTopTracks(@CurrentUser() user: MemberPrincipal): Promise<SpotifyTopTracksOutput> {
    return { tracks: await this.spotify.topTracks(user.id) };
  }

  @MemberGuard()
  @Query(() => SearchSpotifyTracksOutput)
  async searchSpotifyTracks(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: SearchSpotifyTracksInput,
  ): Promise<SearchSpotifyTracksOutput> {
    return { tracks: await this.spotify.searchTracks(user.id, input.query) };
  }

  @MemberGuard()
  @Mutation(() => SetSpotifyAnthemOutput)
  async setSpotifyAnthem(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: SetSpotifyAnthemInput,
  ): Promise<SetSpotifyAnthemOutput> {
    return { spotify: await this.spotify.setAnthem(user.id, input.trackId) };
  }
}
