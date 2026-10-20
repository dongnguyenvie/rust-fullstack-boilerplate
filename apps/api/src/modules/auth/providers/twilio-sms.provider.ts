import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SmsProvider } from './sms.provider';

/** Twilio Programmable Messaging over REST (no SDK). Logs the message sid, never the body. */
@Injectable()
export class TwilioSmsProvider implements SmsProvider {
  private readonly logger = new Logger(TwilioSmsProvider.name);

  constructor(private readonly config: ConfigService) {}

  async send(toE164: string, body: string): Promise<string> {
    const { accountSid, authToken, messagingServiceSid, from } = this.config.getOrThrow<{
      accountSid: string;
      authToken: string;
      messagingServiceSid: string;
      from: string;
    }>('sms.twilio');
    if (!accountSid || !authToken || !(messagingServiceSid || from)) {
      throw new Error(
        'Twilio is not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM)',
      );
    }
    const form = new URLSearchParams({ To: toE164, Body: body });
    if (messagingServiceSid) form.set('MessagingServiceSid', messagingServiceSid);
    else form.set('From', from);

    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await response.json().catch(() => ({}))) as {
      sid?: string;
      message?: string;
      code?: number;
    };
    if (!response.ok || !json.sid) {
      throw new Error(
        `Twilio send failed status=${response.status} code=${json.code ?? '-'} ${json.message ?? ''}`,
      );
    }
    this.logger.log(`sms_sent sid=${json.sid}`);
    return json.sid;
  }
}
