import type { MailSender, OutgoingMail } from '@core/email/mail-sender';

/** In-memory `MailSender` (ENG-452): nothing leaves the process; tests read the OTP code from here. */
export class MailSink implements MailSender {
  readonly sent: OutgoingMail[] = [];

  async send(mail: OutgoingMail) {
    this.sent.push(mail);
    return { messageId: `e2e-${this.sent.length}` };
  }

  /** The newest 6-digit code mailed to `email`, once the `mail` queue worker has delivered it. */
  async otpFor(email: string, after = 0): Promise<string> {
    for (let attempt = 0; attempt < 100; attempt++) {
      const mail = this.sent
        .slice(after)
        .reverse()
        .find((m) => m.to.toLowerCase() === email.toLowerCase());
      const code = mail?.text.match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`No OTP mail for ${email} reached the sink`);
  }
}
