import { JwtService } from '@nestjs/jwt';
import { createConfigFake, TEST_NOW, useFixedClock, useRealClock } from '@test/index';
import { LiveKitVideoProvider, roomName, StubVideoProvider } from './video.provider';

const SECRET = 'secret-secret-secret-secret';

describe('video providers (CHA-104..106)', () => {
  afterEach(() => {
    useRealClock();
    jest.restoreAllMocks();
  });

  it('CHA-105: the room is call_<callId>', () => {
    expect(roomName('abc')).toBe('call_abc');
  });

  it('CHA-106: the stub hands out a `stub` token with no server URL, valid 2 minutes', async () => {
    useFixedClock();
    const stub = new StubVideoProvider();
    await expect(stub.createRoom()).resolves.toBeUndefined();
    await expect(stub.closeRoom()).resolves.toBeUndefined();
    await expect(stub.join('call_1')).resolves.toEqual({
      provider: 'stub',
      url: null,
      token: 'stub',
      room: 'call_1',
      expiresAt: new Date(TEST_NOW.getTime() + 120_000),
    });
  });

  describe('LiveKit', () => {
    const config = createConfigFake({
      'chats.livekit.url': 'wss://lk.example.test/',
      'chats.livekit.apiKey': 'key',
      'chats.livekit.apiSecret': SECRET,
    });

    it('CHA-105: a 2-minute token for one member and one room: camera and mic, no data channel', async () => {
      const provider = new LiveKitVideoProvider(config);
      const join = await provider.join('call_1', 'user-1', 'Lan');
      expect(join).toMatchObject({ provider: 'livekit', url: 'wss://lk.example.test/', room: 'call_1' });
      const claims = await new JwtService({}).verifyAsync<{ exp: number; iat: number }>(join.token, {
        secret: SECRET,
      });
      expect(claims).toMatchObject({
        iss: 'key',
        sub: 'user-1',
        name: 'Lan',
        video: {
          room: 'call_1',
          roomJoin: true,
          canPublish: true,
          canSubscribe: true,
          canPublishData: false,
          canPublishSources: ['camera', 'microphone'],
        },
      });
      expect(claims.exp - claims.iat).toBe(120);
    });

    it('CHA-105, CHA-112: creates and deletes rooms through the RoomService over HTTP', async () => {
      const fetch = jest
        .spyOn(global, 'fetch')
        .mockImplementation(async () => new Response('{}', { status: 200 }));
      const provider = new LiveKitVideoProvider(config);
      await provider.createRoom('call_1');
      await provider.closeRoom('call_1');
      expect(fetch.mock.calls.map(([url]) => url)).toEqual([
        'https://lk.example.test/twirp/livekit.RoomService/CreateRoom',
        'https://lk.example.test/twirp/livekit.RoomService/DeleteRoom',
      ]);
      expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string)).toEqual({
        name: 'call_1',
        max_participants: 2,
        empty_timeout: 30,
      });
      expect(JSON.parse(fetch.mock.calls[1]![1]!.body as string)).toEqual({ room: 'call_1' });
    });

    it('room management is best effort: an error status or a network failure does not throw', async () => {
      const provider = new LiveKitVideoProvider(config);
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(new Response('', { status: 500 }))
        .mockRejectedValueOnce(new Error('offline'));
      await expect(provider.createRoom('call_1')).resolves.toBeUndefined();
      await expect(provider.closeRoom('call_1')).resolves.toBeUndefined();
    });
  });
});
