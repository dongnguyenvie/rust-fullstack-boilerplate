import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createVerify } from 'node:crypto';
import type { EmailProviderEvent } from './marketing.constants';

/** The SNS HTTP(S) envelope (https://docs.aws.amazon.com/sns/latest/dg/sns-message-and-json-formats.html). */
export interface SnsEnvelope {
  Type: 'Notification' | 'SubscriptionConfirmation' | 'UnsubscribeConfirmation' | string;
  MessageId: string;
  TopicArn: string;
  Message: string;
  Timestamp: string;
  Signature: string;
  SignatureVersion: string;
  SigningCertURL: string;
  Subject?: string;
  Token?: string;
  SubscribeURL?: string;
}

/** The parts of an SES event (identity notification or configuration-set event) the handler needs. */
interface SesEvent {
  notificationType?: string;
  eventType?: string;
  mail?: { commonHeaders?: { messageId?: string } };
  bounce?: { bounceType?: string; bouncedRecipients?: { emailAddress?: string }[] };
  complaint?: { complainedRecipients?: { emailAddress?: string }[] };
}

const SNS_HOST = /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/;
const SIGNED_KEYS: Record<string, (keyof SnsEnvelope)[]> = {
  Notification: ['Message', 'MessageId', 'Subject', 'Timestamp', 'TopicArn', 'Type'],
  SubscriptionConfirmation: [
    'Message',
    'MessageId',
    'SubscribeURL',
    'Timestamp',
    'Token',
    'TopicArn',
    'Type',
  ],
  UnsubscribeConfirmation: ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'],
};

/**
 * MKT-20: Amazon SES events delivered by SNS, mapped to the normalised
 * `EmailProviderEvent` of MKT-17. The SNS signature is checked against the
 * AWS signing certificate and the topic must be in `SES_SNS_TOPIC_ARNS`.
 */
@Injectable()
export class SesSnsAdapter {
  private readonly logger = new Logger(SesSnsAdapter.name);
  private readonly topics: Set<string>;
  private readonly certs = new Map<string, string>();

  constructor(config: ConfigService) {
    this.topics = new Set(config.get<string[]>('mail.sesSnsTopicArns') ?? []);
  }

  /** False when nothing is configured: the endpoint then refuses every call. */
  get enabled(): boolean {
    return this.topics.size > 0;
  }

  /** Topic allowed and signature valid. */
  async verify(envelope: SnsEnvelope): Promise<boolean> {
    if (!envelope || typeof envelope !== 'object' || !this.topics.has(envelope.TopicArn)) return false;
    const keys = SIGNED_KEYS[envelope.Type];
    if (!keys || !isSnsUrl(envelope.SigningCertURL, '.pem')) return false;
    const algorithm =
      envelope.SignatureVersion === '1'
        ? 'RSA-SHA1'
        : envelope.SignatureVersion === '2'
          ? 'RSA-SHA256'
          : null;
    if (!algorithm) return false;
    const payload = keys
      .filter((k) => envelope[k] != null)
      .map((k) => `${k}\n${envelope[k]}\n`)
      .join('');
    try {
      const cert = await this.cert(envelope.SigningCertURL);
      return createVerify(algorithm).update(payload, 'utf8').verify(cert, envelope.Signature, 'base64');
    } catch (error) {
      this.logger.warn(`sns_verify_failed ${(error as Error).message}`);
      return false;
    }
  }

  /** Subscribing the endpoint to the topic: SNS waits for a GET on `SubscribeURL`. */
  async confirmSubscription(envelope: SnsEnvelope): Promise<void> {
    if (!envelope.SubscribeURL || !isSnsUrl(envelope.SubscribeURL)) return;
    const res = await fetch(envelope.SubscribeURL, { signal: AbortSignal.timeout(8000) });
    this.logger.log(`sns_subscription_confirmed topic=${envelope.TopicArn} status=${res.status}`);
  }

  /** Permanent bounces, complaints and opens; everything else (transient bounce, delivery, send) maps to nothing. */
  toEvents(envelope: SnsEnvelope): EmailProviderEvent[] {
    let ses: SesEvent;
    try {
      ses = JSON.parse(envelope.Message) as SesEvent;
    } catch {
      return [];
    }
    const kind = ses.eventType ?? ses.notificationType;
    const messageId = normaliseMessageId(ses.mail?.commonHeaders?.messageId);
    if (kind === 'Bounce') {
      if (ses.bounce?.bounceType !== 'Permanent') return [];
      return recipients(ses.bounce.bouncedRecipients).map((email) => ({ type: 'bounce', email, messageId }));
    }
    if (kind === 'Complaint') {
      return recipients(ses.complaint?.complainedRecipients).map((email) => ({
        type: 'complaint',
        email,
        messageId,
      }));
    }
    if (kind === 'Open' && messageId) return [{ type: 'open', messageId }];
    return [];
  }

  private async cert(url: string): Promise<string> {
    const cached = this.certs.get(url);
    if (cached) return cached;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`signing cert ${res.status}`);
    const pem = await res.text();
    this.certs.set(url, pem);
    return pem;
  }
}

function isSnsUrl(value: string, suffix = ''): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && SNS_HOST.test(url.hostname) && url.pathname.endsWith(suffix);
  } catch {
    return false;
  }
}

function recipients(list: { emailAddress?: string }[] | undefined): string[] {
  return (list ?? []).map((r) => r.emailAddress?.trim()).filter((e): e is string => !!e);
}

/** Stored delivery ids are the SMTP `Message-ID` as nodemailer returns it, with angle brackets. */
function normaliseMessageId(id: string | undefined): string | null {
  const trimmed = id?.trim();
  if (!trimmed) return null;
  return trimmed.startsWith('<') ? trimmed : `<${trimmed}>`;
}
