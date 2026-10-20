import { GUARDS_METADATA } from '@nestjs/common/constants';
import { SubscriptionStore, SubscriptionTier } from '@repo/core';
import type { MemberPrincipal } from '@core/auth/principals';
import { MemberAuthGuard } from '@core/guards/member-auth.guard';
import type { ConsumablesService } from './consumables/consumables.service';
import type { GooglePlayPurchasesService } from './google-play/google-play-purchases.service';
import type { PromoCodesService } from './promo/promo-codes.service';
import type { ReferralsService } from './referrals/referrals.service';
import { SubscriptionsResolver } from './subscriptions.resolver';
import type { SubscriptionsService } from './subscriptions.service';

describe('SubscriptionsResolver', () => {
  const subscriptions = {
    mySubscription: jest.fn(),
    products: jest.fn(),
    verifyAppStorePurchase: jest.fn(),
    restorePurchases: jest.fn(),
  };
  const googlePlay = { verifyPlayPurchase: jest.fn(), restorePurchases: jest.fn() };
  const promoCodes = { redeem: jest.fn() };
  const referrals = { myInvite: jest.fn(), applyCode: jest.fn() };
  const consumables = {
    products: jest.fn(),
    balances: jest.fn(),
    verifyAppStoreConsumable: jest.fn(),
    verifyPlayConsumable: jest.fn(),
  };
  const member = { id: 'member-1' } as MemberPrincipal;
  const subscription = { plan: SubscriptionTier.GOLD };
  const balances = { superLikes: 5, boosts: 1 };
  let resolver: SubscriptionsResolver;

  beforeEach(() => {
    jest.clearAllMocks();
    subscriptions.mySubscription.mockResolvedValue(subscription);
    // Built directly: MemberGuard() pulls in the auth guards, asserted below through their metadata.
    resolver = new SubscriptionsResolver(
      subscriptions as unknown as SubscriptionsService,
      googlePlay as unknown as GooglePlayPurchasesService,
      promoCodes as unknown as PromoCodesService,
      referrals as unknown as ReferralsService,
      consumables as unknown as ConsumablesService,
    );
  });

  it.each(Object.getOwnPropertyNames(SubscriptionsResolver.prototype).filter((m) => m !== 'constructor'))(
    'SUB-11: %s is for signed-in members only',
    (method) => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        SubscriptionsResolver.prototype[method as keyof SubscriptionsResolver],
      );
      expect(guards).toContain(MemberAuthGuard);
    },
  );

  it('SUB-4: mySubscription wraps the plan of the caller', async () => {
    await expect(resolver.mySubscription(member)).resolves.toEqual({ subscription });
    expect(subscriptions.mySubscription).toHaveBeenCalledWith('member-1');
  });

  it('SUB-5: subscriptionProducts wraps the catalog', async () => {
    subscriptions.products.mockReturnValue([{ productId: 'hf_gold_1m' }]);
    await expect(resolver.subscriptionProducts()).resolves.toEqual({
      products: [{ productId: 'hf_gold_1m' }],
    });
  });

  it('SUB-7: verifyAppStorePurchase verifies for the caller', async () => {
    subscriptions.verifyAppStorePurchase.mockResolvedValue(subscription);
    await expect(resolver.verifyAppStorePurchase(member, { signedTransaction: 'jws' })).resolves.toEqual({
      subscription,
    });
    expect(subscriptions.verifyAppStorePurchase).toHaveBeenCalledWith('member-1', 'jws');
  });

  it('SUB-7: verifyPlayPurchase verifies for the caller', async () => {
    googlePlay.verifyPlayPurchase.mockResolvedValue(subscription);
    await expect(
      resolver.verifyPlayPurchase(member, { productId: 'hf_gold_1m', purchaseToken: 't' }),
    ).resolves.toEqual({ subscription });
    expect(googlePlay.verifyPlayPurchase).toHaveBeenCalledWith('member-1', 'hf_gold_1m', 't');
  });

  describe('restorePurchases (SUB-10)', () => {
    it('SUB-10: App Store transactions go to the App Store path', async () => {
      subscriptions.restorePurchases.mockResolvedValue(subscription);
      await expect(
        resolver.restorePurchases(member, {
          store: SubscriptionStore.APP_STORE,
          signedTransactions: ['a'],
        } as never),
      ).resolves.toEqual({ subscription });
      expect(subscriptions.restorePurchases).toHaveBeenCalledWith('member-1', SubscriptionStore.APP_STORE, [
        'a',
      ]);
      expect(googlePlay.restorePurchases).not.toHaveBeenCalled();
    });

    it('SUB-10: Play tokens go to the Play path', async () => {
      googlePlay.restorePurchases.mockResolvedValue(subscription);
      await expect(
        resolver.restorePurchases(member, {
          store: SubscriptionStore.PLAY_STORE,
          purchaseTokens: ['t'],
        } as never),
      ).resolves.toEqual({ subscription });
      expect(googlePlay.restorePurchases).toHaveBeenCalledWith('member-1', ['t']);
    });

    it('SUB-10: missing lists are empty', async () => {
      await resolver.restorePurchases(member, { store: SubscriptionStore.APP_STORE } as never);
      await resolver.restorePurchases(member, { store: SubscriptionStore.PLAY_STORE } as never);
      expect(subscriptions.restorePurchases).toHaveBeenCalledWith(
        'member-1',
        SubscriptionStore.APP_STORE,
        [],
      );
      expect(googlePlay.restorePurchases).toHaveBeenCalledWith('member-1', []);
    });
  });

  it('SUB-29: redeemPromoCode redeems, then returns the resulting plan', async () => {
    await expect(resolver.redeemPromoCode(member, { code: 'SPRING' })).resolves.toEqual({ subscription });
    expect(promoCodes.redeem).toHaveBeenCalledWith('member-1', 'SPRING');
    expect(promoCodes.redeem.mock.invocationCallOrder[0]).toBeLessThan(
      subscriptions.mySubscription.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it('SUB-29: a refused code returns no plan', async () => {
    promoCodes.redeem.mockRejectedValue(new Error('PROMO_CODE_INVALID'));
    await expect(resolver.redeemPromoCode(member, { code: 'NOPE' })).rejects.toThrow('PROMO_CODE_INVALID');
    expect(subscriptions.mySubscription).not.toHaveBeenCalled();
  });

  it('SUB-42, SUB-43: packs and balances are wrapped', async () => {
    consumables.products.mockResolvedValue([{ productId: 'hf_boosts_1' }]);
    consumables.balances.mockResolvedValue(balances);
    await expect(resolver.consumableProducts()).resolves.toEqual({
      products: [{ productId: 'hf_boosts_1' }],
    });
    await expect(resolver.myBalances(member)).resolves.toEqual({ balances });
    expect(consumables.balances).toHaveBeenCalledWith('member-1');
  });

  it('SUB-42: consumable purchases are verified for the caller', async () => {
    consumables.verifyAppStoreConsumable.mockResolvedValue(balances);
    consumables.verifyPlayConsumable.mockResolvedValue(balances);
    await expect(resolver.verifyAppStoreConsumable(member, { signedTransaction: 'jws' })).resolves.toEqual({
      balances,
    });
    await expect(
      resolver.verifyPlayConsumable(member, { productId: 'hf_boosts_1', purchaseToken: 't' }),
    ).resolves.toEqual({ balances });
    expect(consumables.verifyAppStoreConsumable).toHaveBeenCalledWith('member-1', 'jws');
    expect(consumables.verifyPlayConsumable).toHaveBeenCalledWith('member-1', 'hf_boosts_1', 't');
  });

  it('SUB-31, SUB-32: invite progress and applying a code', async () => {
    const invite = { code: 'ABC123' };
    referrals.myInvite.mockResolvedValue(invite);
    referrals.applyCode.mockResolvedValue(invite);
    await expect(resolver.myInvite(member)).resolves.toEqual({ invite });
    await expect(resolver.applyInviteCode(member, { code: 'XYZ789' })).resolves.toEqual({ invite });
    expect(referrals.applyCode).toHaveBeenCalledWith('member-1', 'XYZ789');
  });
});
