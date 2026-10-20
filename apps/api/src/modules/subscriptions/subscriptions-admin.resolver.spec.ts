import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { PERMISSIONS_KEY } from '@core/guards/permissions.guard';
import { createTestingModule } from '@test/index';
import { PromoCodesService } from './promo/promo-codes.service';
import { AdminSubscriptionsResolver } from './subscriptions-admin.resolver';

describe('AdminSubscriptionsResolver (SUB-28)', () => {
  const promoCodes = { list: jest.fn(), create: jest.fn(), setActive: jest.fn() };
  const admin = { id: 'admin-1' } as StaffPrincipal;
  const meta = { ip: '203.0.113.7', userAgent: 'jest' } as never;
  const promoCode = { id: 'p1', code: 'SPRING' };
  let resolver: AdminSubscriptionsResolver;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await createTestingModule(
      [AdminSubscriptionsResolver],
      [{ token: PromoCodesService, useValue: promoCodes }],
    );
    resolver = module.get(AdminSubscriptionsResolver);
  });

  it.each(['adminPromoCodes', 'adminCreatePromoCode', 'adminSetPromoCodeActive'] as const)(
    'SUB-28: %s needs the app config write permission',
    (method) => {
      expect(Reflect.getMetadata(PERMISSIONS_KEY, AdminSubscriptionsResolver.prototype[method])).toEqual([
        PermissionKey.APP_CONFIG_WRITE,
      ]);
    },
  );

  it('SUB-28: lists promo codes', async () => {
    promoCodes.list.mockResolvedValue([promoCode]);
    await expect(resolver.adminPromoCodes()).resolves.toEqual({ promoCodes: [promoCode] });
  });

  it('SUB-28: create passes the admin id and client meta', async () => {
    promoCodes.create.mockResolvedValue(promoCode);
    const input = { code: 'SPRING', plan: 'GOLD', durationDays: 30 } as never;
    await expect(resolver.adminCreatePromoCode(admin, input, meta)).resolves.toEqual({ promoCode });
    expect(promoCodes.create).toHaveBeenCalledWith('admin-1', input, meta);
  });

  it('SUB-28: setActive passes id, flag, admin id and meta', async () => {
    promoCodes.setActive.mockResolvedValue(promoCode);
    await expect(resolver.adminSetPromoCodeActive(admin, { id: 'p1', active: false }, meta)).resolves.toEqual(
      { promoCode },
    );
    expect(promoCodes.setActive).toHaveBeenCalledWith('admin-1', 'p1', false, meta);
  });
});
