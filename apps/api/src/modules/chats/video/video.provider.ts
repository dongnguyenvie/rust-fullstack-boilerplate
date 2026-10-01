import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { CALL_LIMITS } from '../calls.constants';

/** DI token for the CHA-104 provider: LiveKit when `LIVEKIT_URL` is set, else the dev stub (CHA-106). */
export const VIDEO_PROVIDER = 'VIDEO_PROVIDER';

export interface VideoJoin {
  provider: string;
  /** Server URL the client connects to; null for the stub. */
  url: string | null;
  token: string;
  room: string;
  expiresAt: Date;
}

/** A managed WebRTC SFU; the API only names rooms and mints tokens, media never passes through it. */
export interface VideoProvider {
  readonly name: string;
  /** CHA-105: best effort; a provider that creates rooms on first join may do nothing. */
  createRoom(room: string): Promise<void>;
  /** CHA-105: a short-lived token for one member and one room. */
  join(room: string, identity: string, displayName: string): Promise<VideoJoin>;
  /** CHA-112, CHA-115: disconnects everyone. Best effort. */
  closeRoom(room: string): Promise<void>;
}

/** `call_<callId>` (CHA-105). */
export const roomName = (callId: string) => `call_${callId}`;

/**
 * LiveKit (Cloud or self-hosted, CHA-104). Access tokens are HS256 JWTs signed
 * with the API secret; room management goes through the Twirp `RoomService`.
 */
@Injectable()
export class LiveKitVideoProvider implements VideoProvider {
  readonly name = 'livekit';
  private readonly logger = new Logger(LiveKitVideoProvider.name);
  private readonly jwt = new JwtService({});
  private readonly url: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly timeoutMs = 3000;

  constructor(config: ConfigService) {
    this.url = config.get<string>('LIVEKIT_URL')?.trim() ?? '';
    this.apiKey = config.get<string>('LIVEKIT_API_KEY')?.trim() ?? '';
    this.apiSecret = config.get<string>('LIVEKIT_API_SECRET')?.trim() ?? '';
  }

  async createRoom(room: string): Promise<void> {
    await this.roomService('CreateRoom', { name: room, max_participants: 2, empty_timeout: 30 });
  }

  async join(room: string, identity: string, displayName: string): Promise<VideoJoin> {
    const expiresAt = new Date(Date.now() + CALL_LIMITS.tokenTtlS * 1000);
    const token = await this.sign(
      {
        name: displayName,
        video: {
          room,
          roomJoin: true,
          canPublish: true,
          canSubscribe: true,
          canPublishData: false,
          canPublishSources: ['camera', 'microphone'],
        },
      },
      identity,
      CALL_LIMITS.tokenTtlS,
    );
    return { provider: this.name, url: this.url, token, room, expiresAt };
  }

  async closeRoom(room: string): Promise<void> {
    await this.roomService('DeleteRoom', { room });
  }

  private sign(claims: Record<string, unknown>, subject: string, ttlS: number): Promise<string> {
    return this.jwt.signAsync(claims, {
      secret: this.apiSecret,
      algorithm: 'HS256',
      issuer: this.apiKey,
      subject,
      jwtid: subject,
      notBefore: 0,
      expiresIn: ttlS,
    });
  }

  private async roomService(
    method: 'CreateRoom' | 'DeleteRoom',
    body: Record<string, unknown>,
  ): Promise<void> {
    const base = this.url.replace(/^ws(s?):\/\//, 'http$1://').replace(/\/$/, '');
    try {
      const token = await this.sign({ video: { roomCreate: true } }, 'heart-flint-api', 60);
      const res = await fetch(`${base}/twirp/livekit.RoomService/${method}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!res.ok && res.status !== 404) this.logger.warn(`LiveKit ${method} answered ${res.status}`);
    } catch (error) {
      this.logger.warn(`LiveKit ${method} failed: ${(error as Error).message}`);
    }
  }
}

/** CHA-106: dev without a provider; the clients run the flow with a local preview only. */
@Injectable()
export class StubVideoProvider implements VideoProvider {
  readonly name = 'stub';

  async createRoom(): Promise<void> {}

  async join(room: string): Promise<VideoJoin> {
    return {
      provider: this.name,
      url: null,
      token: 'stub',
      room,
      expiresAt: new Date(Date.now() + CALL_LIMITS.tokenTtlS * 1000),
    };
  }

  async closeRoom(): Promise<void> {}
}
