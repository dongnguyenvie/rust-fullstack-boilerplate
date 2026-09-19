import { Body, Controller, HttpCode, HttpStatus, Post, UnauthorizedException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SUBSCRIPTION_ERRORS } from './subscriptions.constants';
import { SubscriptionError } from './subscriptions.error';
import { SubscriptionsService } from './subscriptions.service';

/** App Store Server Notifications v2 (SUB-12): `{ signedPayload }`, signed by Apple, no member auth. */
@ApiExcludeController()
@Controller('webhooks')
export class AppStoreWebhookController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Post('app-store')
  @HttpCode(HttpStatus.OK)
  async appStore(@Body() body: { signedPayload?: unknown }): Promise<Record<string, never>> {
    if (typeof body?.signedPayload !== 'string' || !body.signedPayload) throw new UnauthorizedException();
    try {
      await this.subscriptions.handleAppStoreNotification(body.signedPayload);
    } catch (error) {
      // A forged or unsigned payload changes nothing and is refused. Anything else is a 5xx so Apple retries.
      if (error instanceof SubscriptionError && error.code === SUBSCRIPTION_ERRORS.invalidPurchase) {
        throw new UnauthorizedException();
      }
      throw error;
    }
    return {};
  }
}
