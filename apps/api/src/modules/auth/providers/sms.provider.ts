/** DI token for the SMS gateway (ACC-155). */
export const SMS_PROVIDER = 'SMS_PROVIDER';

export interface SmsProvider {
  /**
   * Sends one text to an E.164 number. Resolves with the provider message id. `locale` is the
   * language `body` is written in; a real gateway ignores it, the email sandbox uses it for its frame.
   */
  send(toE164: string, body: string, locale?: 'en' | 'vi'): Promise<string>;
}
