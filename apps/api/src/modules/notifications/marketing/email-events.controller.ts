import { Body, Controller, Headers, HttpCode, HttpStatus, Post, Query, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { timingSafeEqual } from 'node:crypto';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { MarketingConsentSource } from './marketing.constants';
import { MarketingConsentService, type EmailProviderEvent } from './marketing-consent.service';
import { MarketingError } from './marketing.error';

const EVENT_TYPES = new Set(['bounce', 'complaint', 'open']);

/**
 * Mail clients and the email provider, no member auth:
 * - `POST /api/email/unsubscribe?token=` — RFC 8058 one-click (MKT-14), body `List-Unsubscribe=One-Click`.
 * - `POST /api/email/events` — provider events (MKT-17, MKT-18), shared secret header.
 */
@ApiExcludeController()
@Controller('email')
export class EmailEventsController {
  private readonly webhookSecret: string;

  constructor(
    private readonly consent: MarketingConsentService,
    config: ConfigService,
  ) {
    this.webhookSecret = config.get<string>('EMAIL_WEBHOOK_SECRET')?.trim() ?? '';
  }

  @Post('unsubscribe')
  @HttpCode(HttpStatus.OK)
  async oneClick(@Query('token') token: string | undefined, @ClientMetaParam() meta: ClientMeta): Promise<string> {
    try {
      await this.consent.unsubscribe(token ?? '', MarketingConsentSource.ONE_CLICK, meta);
    } catch (error) {
      if (error instanceof MarketingError) throw new UnauthorizedException();
      throw error;
    }
    return '';
  }

  @Post('events')
  @HttpCode(HttpStatus.OK)
  async events(
    @Headers('x-email-webhook-secret') secret: string | undefined,
    @Body() body: unknown,
  ): Promise<Record<string, never>> {
    if (!this.webhookSecret || !secret || !safeEqual(secret, this.webhookSecret)) throw new UnauthorizedException();
    const events = (Array.isArray(body) ? body : [body]).filter(isEvent);
    for (const event of events) await this.consent.handleProviderEvent(event);
    return {};
  }
}

function isEvent(value: unknown): value is EmailProviderEvent {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.type === 'string' &&
    EVENT_TYPES.has(v.type) &&
    (v.email == null || typeof v.email === 'string') &&
    (v.messageId == null || typeof v.messageId === 'string')
  );
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
