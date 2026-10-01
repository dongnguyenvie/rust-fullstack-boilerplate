import { Controller, Get, Query, Redirect } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SpotifyService } from './spotify.service';

/** PRO-160: Spotify's OAuth redirect target (`SPOTIFY_REDIRECT_URI`). No member auth: `state` identifies the member. */
@ApiExcludeController()
@Controller('oauth/spotify')
export class SpotifyController {
  constructor(private readonly spotify: SpotifyService) {}

  @Get('callback')
  @Redirect()
  async callback(
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') error?: string,
  ): Promise<{ url: string; statusCode: number }> {
    return { url: await this.spotify.handleCallback({ code, state, error }), statusCode: 302 };
  }
}
