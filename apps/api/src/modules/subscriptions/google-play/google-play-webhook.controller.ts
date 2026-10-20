import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SubscriptionErrorCode } from '@repo/core';
import { SubscriptionError } from '../subscriptions.errors';
import { GooglePlayPurchasesService } from './google-play-purchases.service';
import { GooglePlayService } from './google-play.service';
import type { PubSubPushBody } from './google-play.types';

/** Real-time Developer Notifications (SUB-12): Pub/Sub push signed with a Google JWT, no member auth. */
@ApiExcludeController()
@Controller('webhooks')
export class GooglePlayWebhookController {
  constructor(
    private readonly play: GooglePlayService,
    private readonly purchases: GooglePlayPurchasesService,
  ) {}

  @Post('google-play')
  @HttpCode(HttpStatus.OK)
  async googlePlay(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: PubSubPushBody,
  ): Promise<Record<string, never>> {
    if (!(await this.play.verifyPushToken(authorization))) throw new UnauthorizedException();
    try {
      await this.purchases.handlePush(body);
    } catch (error) {
      // A malformed message changes nothing and is refused (400). Anything else is a 5xx so Pub/Sub retries.
      if (error instanceof SubscriptionError && error.code === SubscriptionErrorCode.INVALID_PURCHASE) {
        throw new BadRequestException();
      }
      throw error;
    }
    return {};
  }
}
