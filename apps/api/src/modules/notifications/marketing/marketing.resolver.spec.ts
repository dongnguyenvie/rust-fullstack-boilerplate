import { MarketingConsentSource } from '@repo/core';
import type { MemberPrincipal } from '@core/auth/principals';
import { MarketingConsentService } from './marketing-consent.service';
import { MarketingResolver } from './marketing.resolver';

describe('MarketingResolver', () => {
  const consent = { state: jest.fn(), set: jest.fn(), unsubscribe: jest.fn() };
  const member = { id: 'user-1' } as MemberPrincipal;
  const meta = { ip: '203.0.113.7', userAgent: 'jest' };
  const state = { optIn: true, changedAt: new Date(), source: MarketingConsentSource.SETTINGS };
  let resolver: MarketingResolver;

  // Constructed directly: the method guards (MemberGuard, PublicRateLimit) are not under test here.
  beforeEach(() => {
    resolver = new MarketingResolver(consent as unknown as MarketingConsentService);
  });

  it('MKT-1: returns the member consent', async () => {
    consent.state.mockResolvedValue(state);
    await expect(resolver.marketingEmailConsent(member)).resolves.toEqual({ consent: state });
    expect(consent.state).toHaveBeenCalledWith('user-1');
  });

  it('MKT-2: sets the opt-in with the source and client meta', async () => {
    consent.set.mockResolvedValue(state);
    const input = { optIn: true, source: MarketingConsentSource.SETTINGS };
    await expect(resolver.setMarketingEmailOptIn(member, input as never, meta)).resolves.toEqual({
      consent: state,
    });
    expect(consent.set).toHaveBeenCalledWith('user-1', true, MarketingConsentSource.SETTINGS, meta);
  });

  it('MKT-15: the public unsubscribe uses source UNSUBSCRIBE_LINK', async () => {
    consent.unsubscribe.mockResolvedValue(true);
    await expect(resolver.unsubscribeMarketingEmail({ token: 'tok' } as never, meta)).resolves.toEqual({
      ok: true,
    });
    expect(consent.unsubscribe).toHaveBeenCalledWith('tok', MarketingConsentSource.UNSUBSCRIBE_LINK, meta);
  });
});
