import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { type EmailProviderEvent } from './marketing.constants';
import { MarketingConsentService } from './marketing-consent.service';
import { MarketingError } from './marketing.errors';
import { SesSnsAdapter, type SnsEnvelope } from './ses-sns.adapter';
import { MarketingConsentSource } from '@repo/core';

const EVENT_TYPES = new Set(['bounce', 'complaint', 'open']);

/**
 * Mail clients and the email provider, no member auth:
 * - `POST /api/email/unsubscribe?token=` — RFC 8058 one-click (MKT-14), body `List-Unsubscribe=One-Click`.
 * - `POST /api/email/events` — provider events (MKT-17, MKT-18), shared secret header.
 * - `POST /api/email/events/ses` — Amazon SES events through SNS (MKT-20), SNS signature.
 */
@ApiExcludeController()
@Controller('email')
export class EmailEventsController {
  private readonly webhookSecret: string;

  constructor(
    private readonly consent: MarketingConsentService,
    private readonly ses: SesSnsAdapter,
    config: ConfigService,
  ) {
    this.webhookSecret = config.get<string>('mail.webhookSecret') ?? '';
  }

  @Post('unsubscribe')
  @HttpCode(HttpStatus.OK)
  async oneClick(
    @Query('token') token: string | undefined,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<string> {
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
    if (!this.webhookSecret || !secret || !safeEqual(secret, this.webhookSecret))
      throw new UnauthorizedException();
    const events = (Array.isArray(body) ? body : [body]).filter(isEvent);
    for (const event of events) await this.consent.handleProviderEvent(event);
    return {};
  }

  /** MKT-20: SNS posts JSON as `text/plain`, so the body is read here when the JSON parser skipped it. */
  @Post('events/ses')
  @HttpCode(HttpStatus.OK)
  async sesEvents(@Req() req: Request): Promise<Record<string, never>> {
    if (!this.ses.enabled) throw new UnauthorizedException();
    const envelope = await snsEnvelope(req);
    if (!envelope || !(await this.ses.verify(envelope))) throw new UnauthorizedException();
    if (envelope.Type === 'SubscriptionConfirmation') {
      await this.ses.confirmSubscription(envelope);
    } else if (envelope.Type === 'Notification') {
      for (const event of this.ses.toEvents(envelope)) await this.consent.handleProviderEvent(event);
    }
    return {};
  }
}

async function snsEnvelope(req: Request): Promise<SnsEnvelope | null> {
  if (req.body && typeof req.body === 'object' && 'Type' in req.body) return req.body as SnsEnvelope;
  let raw = typeof req.body === 'string' ? req.body : '';
  if (!raw && req.readable) {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > 256 * 1024) return null;
      chunks.push(chunk as Buffer);
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as SnsEnvelope) : null;
  } catch {
    return null;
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
