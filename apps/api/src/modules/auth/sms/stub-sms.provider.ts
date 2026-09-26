import { Injectable, Logger } from '@nestjs/common';
import type { SmsProvider } from './sms-provider';

/** Dev only: logs the message, code included. The module refuses to bind it in production. */
@Injectable()
export class StubSmsProvider implements SmsProvider {
  private readonly logger = new Logger('StubSms');

  async send(toE164: string, body: string): Promise<string> {
    this.logger.log(`to=${toE164} body="${body}"`);
    return `stub-${Date.now()}`;
  }
}
