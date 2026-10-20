import { NotificationTypeV2 } from '@apple/app-store-server-library';
import { CONSUMABLE_PRODUCTS, ConsumableKind, SubscriptionErrorCode, SubscriptionStore } from '@repo/core';
import { createTestingModule } from '@test/index';
import { GooglePlayService } from '../google-play/google-play.service';
import { AppStoreService } from '../services/app-store.service';
import { SubscriptionError } from '../subscriptions.errors';
import { BalanceService } from './balance.service';
import { ConsumablesService } from './consumables.service';

const USER = '0b8a3c4e-1f2d-4c5b-9a6e-7d8f9a0b1c2d';
const OTHER = '9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f';

describe('ConsumablesService', () => {
  let service: ConsumablesService;
  let appStore: { verifyTransaction: jest.Mock };
  let play: { fetchProduct: jest.Mock };
  let balance: { balances: jest.Mock; findPurchase: jest.Mock; credit: jest.Mock; debit: jest.Mock };

  beforeEach(async () => {
    appStore = {
      verifyTransaction: jest
        .fn()
        .mockResolvedValue({ productId: 'hf_super_likes_15', transactionId: 'tx-1', appAccountToken: USER }),
    };
    play = {
      fetchProduct: jest.fn().mockResolvedValue({ purchaseState: 0, obfuscatedExternalAccountId: USER }),
    };
    balance = {
      balances: jest.fn().mockResolvedValue({ [ConsumableKind.SUPER_LIKES]: 15, [ConsumableKind.BOOSTS]: 1 }),
      findPurchase: jest.fn().mockResolvedValue(null),
      credit: jest.fn().mockResolvedValue(true),
      debit: jest.fn().mockResolvedValue(true),
    };
    const module = await createTestingModule(
      [ConsumablesService],
      [
        { token: AppStoreService, useValue: appStore },
        { token: GooglePlayService, useValue: play },
        { token: BalanceService, useValue: balance },
      ],
    );
    service = module.get(ConsumablesService);
  });

  it('SUB-42: lists the consumable catalog', () => {
    expect(service.products()).toEqual(
      CONSUMABLE_PRODUCTS.map((p) => ({ productId: p.id, kind: p.kind, quantity: p.quantity })),
    );
  });

  it('SUB-43: answers balances as superLikes and boosts', async () => {
    await expect(service.balances(USER)).resolves.toEqual({ superLikes: 15, boosts: 1 });
  });

  describe('verifyAppStoreConsumable', () => {
    it('SUB-42: verifies the signed transaction and credits the pack once', async () => {
      await expect(service.verifyAppStoreConsumable(USER, 'jws')).resolves.toEqual({
        superLikes: 15,
        boosts: 1,
      });
      expect(appStore.verifyTransaction).toHaveBeenCalledWith('jws');
      expect(balance.credit).toHaveBeenCalledWith(
        USER,
        ConsumableKind.SUPER_LIKES,
        15,
        SubscriptionStore.APP_STORE,
        'tx-1',
        'hf_super_likes_15',
      );
    });

    it('SUB-9: matches the account token case-insensitively', async () => {
      appStore.verifyTransaction.mockResolvedValue({
        productId: 'hf_boosts_1',
        transactionId: 'tx-1',
        appAccountToken: USER.toUpperCase(),
      });
      await service.verifyAppStoreConsumable(USER, 'jws');
      expect(balance.credit).toHaveBeenCalled();
    });

    it.each([undefined, 'hf_gold_1m', 'hf_super_likes_7'])(
      'SUB-42: product %p is UNKNOWN_PRODUCT',
      async (productId) => {
        appStore.verifyTransaction.mockResolvedValue({
          productId,
          transactionId: 'tx-1',
          appAccountToken: USER,
        });
        await expect(service.verifyAppStoreConsumable(USER, 'jws')).rejects.toMatchObject({
          code: SubscriptionErrorCode.UNKNOWN_PRODUCT,
        });
      },
    );

    it.each([
      ['no transaction id', { transactionId: undefined }],
      ['no account token', { appAccountToken: undefined }],
      ['a revocation date (refunded)', { revocationDate: 1 }],
    ])('SUB-42: a transaction with %s is INVALID_PURCHASE', async (_label, overrides) => {
      appStore.verifyTransaction.mockResolvedValue({
        productId: 'hf_boosts_1',
        transactionId: 'tx-1',
        appAccountToken: USER,
        ...overrides,
      });
      await expect(service.verifyAppStoreConsumable(USER, 'jws')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
      expect(balance.credit).not.toHaveBeenCalled();
    });

    it("SUB-9: another member's transaction is PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT", async () => {
      appStore.verifyTransaction.mockResolvedValue({
        productId: 'hf_boosts_1',
        transactionId: 'tx-1',
        appAccountToken: OTHER,
      });
      await expect(service.verifyAppStoreConsumable(USER, 'jws')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
    });

    it('SUB-42: signature failures from the App Store propagate', async () => {
      appStore.verifyTransaction.mockRejectedValue(
        new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE),
      );
      await expect(service.verifyAppStoreConsumable(USER, 'jws')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
    });
  });

  describe('verifyPlayConsumable', () => {
    it('SUB-42: verifies the token with Play and credits the pack once', async () => {
      await expect(service.verifyPlayConsumable(USER, 'hf_boosts_5', 'tok')).resolves.toEqual({
        superLikes: 15,
        boosts: 1,
      });
      expect(play.fetchProduct).toHaveBeenCalledWith('hf_boosts_5', 'tok');
      expect(balance.credit).toHaveBeenCalledWith(
        USER,
        ConsumableKind.BOOSTS,
        5,
        SubscriptionStore.PLAY_STORE,
        'tok',
        'hf_boosts_5',
      );
    });

    it('SUB-42: an unknown product is UNKNOWN_PRODUCT without asking Play', async () => {
      await expect(service.verifyPlayConsumable(USER, 'hf_gold_1m', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.UNKNOWN_PRODUCT,
      });
      expect(play.fetchProduct).not.toHaveBeenCalled();
    });

    it.each([
      ['cancelled', { purchaseState: 1, obfuscatedExternalAccountId: USER }],
      ['pending', { purchaseState: 2, obfuscatedExternalAccountId: USER }],
      ['without a state', { obfuscatedExternalAccountId: USER }],
      ['without an account id', { purchaseState: 0 }],
    ])('SUB-42: a %s purchase is INVALID_PURCHASE', async (_label, purchase) => {
      play.fetchProduct.mockResolvedValue(purchase);
      await expect(service.verifyPlayConsumable(USER, 'hf_boosts_1', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
      expect(balance.credit).not.toHaveBeenCalled();
    });

    it("SUB-9: another member's purchase is PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT", async () => {
      play.fetchProduct.mockResolvedValue({ purchaseState: 0, obfuscatedExternalAccountId: OTHER });
      await expect(service.verifyPlayConsumable(USER, 'hf_boosts_1', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
    });
  });

  describe('credit (SUB-8 rule for consumables)', () => {
    it('SUB-43: a replayed purchase of the same member credits nothing more', async () => {
      balance.findPurchase.mockResolvedValue({
        userId: USER,
        kind: ConsumableKind.BOOSTS,
        delta: 1,
        productId: 'hf_boosts_1',
      });
      await expect(service.verifyPlayConsumable(USER, 'hf_boosts_1', 'tok')).resolves.toBeDefined();
      expect(balance.findPurchase).toHaveBeenCalledWith(SubscriptionStore.PLAY_STORE, 'tok');
      expect(balance.credit).not.toHaveBeenCalled();
    });

    it('SUB-8: a transaction already credited to another member is PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT', async () => {
      balance.findPurchase.mockResolvedValue({
        userId: OTHER,
        kind: ConsumableKind.BOOSTS,
        delta: 1,
        productId: 'hf_boosts_1',
      });
      await expect(service.verifyPlayConsumable(USER, 'hf_boosts_1', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
      expect(balance.credit).not.toHaveBeenCalled();
    });

    it('SUB-8: losing the insert race to another member is PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT', async () => {
      balance.findPurchase.mockResolvedValueOnce(null).mockResolvedValueOnce({ userId: OTHER });
      balance.credit.mockResolvedValue(false);
      await expect(service.verifyPlayConsumable(USER, 'hf_boosts_1', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
    });

    it('SUB-43: losing the insert race to the same member is fine', async () => {
      balance.findPurchase.mockResolvedValueOnce(null).mockResolvedValueOnce({ userId: USER });
      balance.credit.mockResolvedValue(false);
      await expect(service.verifyPlayConsumable(USER, 'hf_boosts_1', 'tok')).resolves.toEqual({
        superLikes: 15,
        boosts: 1,
      });
    });
  });

  describe('refunds', () => {
    const credited = {
      userId: USER,
      kind: ConsumableKind.SUPER_LIKES,
      delta: 15,
      productId: 'hf_super_likes_15',
    };

    it.each([NotificationTypeV2.REFUND, NotificationTypeV2.REVOKE])(
      'SUB-46: an Apple %s debits the credited pack once',
      async (type) => {
        balance.findPurchase.mockResolvedValue(credited);
        await service.onAppStoreNotification(type, { transactionId: 'tx-1' } as never);
        expect(balance.findPurchase).toHaveBeenCalledWith(SubscriptionStore.APP_STORE, 'tx-1');
        expect(balance.debit).toHaveBeenCalledWith(
          USER,
          ConsumableKind.SUPER_LIKES,
          15,
          SubscriptionStore.APP_STORE,
          'tx-1',
          'hf_super_likes_15',
        );
      },
    );

    it('SUB-46: other Apple notification types change nothing', async () => {
      await service.onAppStoreNotification(NotificationTypeV2.CONSUMPTION_REQUEST, {
        transactionId: 'tx-1',
      } as never);
      expect(balance.findPurchase).not.toHaveBeenCalled();
    });

    it('SUB-46: an Apple refund without a transaction id changes nothing', async () => {
      await service.onAppStoreNotification(NotificationTypeV2.REFUND, {} as never);
      expect(balance.findPurchase).not.toHaveBeenCalled();
    });

    it('SUB-46: a voided Play one-time purchase debits the credited pack', async () => {
      balance.findPurchase.mockResolvedValue({ ...credited, productId: null });
      await service.onPlayVoided('tok');
      expect(balance.debit).toHaveBeenCalledWith(
        USER,
        ConsumableKind.SUPER_LIKES,
        15,
        SubscriptionStore.PLAY_STORE,
        'tok',
        null,
      );
    });

    it('SUB-46: a refund for a purchase that was never credited is ignored', async () => {
      await service.onPlayVoided('tok');
      await service.onAppStoreNotification(NotificationTypeV2.REFUND, { transactionId: 'tx-1' } as never);
      expect(balance.debit).not.toHaveBeenCalled();
    });
  });
});
