/** DI token for the SMS gateway (ACC-155). */
export const SMS_PROVIDER = 'SMS_PROVIDER';

export interface SmsProvider {
  /** Sends one text to an E.164 number. Resolves with the provider message id. */
  send(toE164: string, body: string): Promise<string>;
}
