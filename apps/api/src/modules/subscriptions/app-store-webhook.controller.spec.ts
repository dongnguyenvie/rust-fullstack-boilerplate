import { UnauthorizedException } from '@nestjs/common';
import { SubscriptionErrorCode } from '@repo/core';
import { createTestingModule } from '@test/index';
import { AppStoreWebhookController } from './app-store-webhook.controller';
import { SubscriptionError } from './subscriptions.errors';
import { SubscriptionsService } from './subscriptions.service';

describe('AppStoreWebhookController (SUB-12)', () => {
  let controller: AppStoreWebhookController;
  let subscriptions: { handleAppStoreNotification: jest.Mock };

  beforeEach(async () => {
    subscriptions = { handleAppStoreNotification: jest.fn().mockResolvedValue(undefined) };
    const module = await createTestingModule([], [{ token: SubscriptionsService, useValue: subscriptions }], {
      controllers: [AppStoreWebhookController],
    });
    controller = module.get(AppStoreWebhookController);
  });

  it('SUB-12: a verified notification is handled and acknowledged with {}', async () => {
    await expect(controller.appStore({ signedPayload: 'jws' })).resolves.toEqual({});
    expect(subscriptions.handleAppStoreNotification).toHaveBeenCalledWith('jws');
  });

  it.each([undefined, null, {}, { signedPayload: '' }, { signedPayload: 42 }])(
    'SUB-12: a missing payload (%p) gets 401',
    async (body) => {
      await expect(controller.appStore(body as never)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(subscriptions.handleAppStoreNotification).not.toHaveBeenCalled();
    },
  );

  it('SUB-12: a forged payload (INVALID_PURCHASE) gets 401', async () => {
    subscriptions.handleAppStoreNotification.mockRejectedValue(
      new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE),
    );
    await expect(controller.appStore({ signedPayload: 'forged' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('SUB-12: a processing failure stays a 5xx so Apple retries', async () => {
    const outage = new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE);
    subscriptions.handleAppStoreNotification.mockRejectedValue(outage);
    await expect(controller.appStore({ signedPayload: 'jws' })).rejects.toBe(outage);
    subscriptions.handleAppStoreNotification.mockRejectedValue(new Error('db down'));
    await expect(controller.appStore({ signedPayload: 'jws' })).rejects.toThrow('db down');
  });
});
