import { Module } from '@nestjs/common';
import { TwoFactorService } from './two-factor.service';
import { TwoFactorResolver } from './two-factor.resolver';
import { TotpHelper } from './two-factor.totp.helper';
import { EmailOtpHelper } from './two-factor.email.helper';
import { AttemptsTracker } from './two-factor.attempts';

/**
 * TwoFactorModule — exposes 2FA setup, verify, and disable mutations.
 * Exports TwoFactorService so AuthModule (phase 04) can inject it for login verification.
 * CoreModule (global) provides PrismaService and EMAIL_SERVICE token.
 */
@Module({
  providers: [TwoFactorService, TwoFactorResolver, TotpHelper, EmailOtpHelper, AttemptsTracker],
  exports: [TwoFactorService, TotpHelper],
})
export class TwoFactorModule {}
