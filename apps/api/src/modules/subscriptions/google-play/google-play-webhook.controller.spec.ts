import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { SubscriptionErrorCode } from '@repo/core';
import { createTestingModule } from '@test/index';
import { SubscriptionError } from '../subscriptions.errors';
import { GooglePlayPurchasesService } from './google-play-purchases.service';
import { GooglePlayWebhookController } from './google-play-webhook.controller';
import { GooglePlayService } from './google-play.service';

describe('GooglePlayWebhookController', () => {
  let controller: GooglePlayWebhookController;
  let play: { verifyPushToken: jest.Mock };
  let purchases: { handlePush: jest.Mock };
  const body = { message: { messageId: 'm', data: 'e30=' } };

  beforeEach(async () => {
    play = { verifyPushToken: jest.fn().mockResolvedValue(true) };
    purchases = { handlePush: jest.fn() };
    const module = await createTestingModule(
      [],
      [
        { token: GooglePlayService, useValue: play },
        { token: GooglePlayPurchasesService, useValue: purchases },
      ],
      { controllers: [GooglePlayWebhookController] },
    );
    controller = module.get(GooglePlayWebhookController);
  });

  it('SUB-12: handles a verified push and answers 200 with an empty body', async () => {
    await expect(controller.googlePlay('Bearer jwt', body)).resolves.toEqual({});
    expect(play.verifyPushToken).toHaveBeenCalledWith('Bearer jwt');
    expect(purchases.handlePush).toHaveBeenCalledWith(body);
  });

  it('SUB-12: a push without a valid Google JWT is 401', async () => {
    play.verifyPushToken.mockResolvedValue(false);
    await expect(controller.googlePlay(undefined, body)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(purchases.handlePush).not.toHaveBeenCalled();
  });

  it('SUB-12: a malformed message (INVALID_PURCHASE) is 400', async () => {
    purchases.handlePush.mockRejectedValue(new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE));
    await expect(controller.googlePlay('Bearer jwt', body)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('SUB-12: any other failure propagates as a 5xx so Pub/Sub retries', async () => {
    const error = new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE);
    purchases.handlePush.mockRejectedValue(error);
    await expect(controller.googlePlay('Bearer jwt', body)).rejects.toBe(error);
  });
});
