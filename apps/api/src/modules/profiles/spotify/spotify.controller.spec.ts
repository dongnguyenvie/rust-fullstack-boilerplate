import { SpotifyController } from './spotify.controller';
import type { SpotifyService } from './spotify.service';

describe('SpotifyController (PRO-160)', () => {
  it('PRO-160: the callback redirects (302) to where the service sends the browser', async () => {
    const handleCallback = jest.fn().mockResolvedValue('heartflint://spotify?result=connected');
    const controller = new SpotifyController({ handleCallback } as unknown as SpotifyService);
    await expect(controller.callback('code', 'MOBILE.s', undefined)).resolves.toEqual({
      url: 'heartflint://spotify?result=connected',
      statusCode: 302,
    });
    expect(handleCallback).toHaveBeenCalledWith({ code: 'code', state: 'MOBILE.s', error: undefined });
  });
});
