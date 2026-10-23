import { CampaignSegment, Locale } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { createTestingModule } from '@test/index';
import { CampaignAudienceService } from './campaign-audience.service';
import { CampaignPreviewService } from './campaign-preview.service';
import { CampaignReaderService } from './campaign-reader.service';
import { CampaignsService } from './campaigns.service';
import { AdminCampaignsResolver } from './marketing-admin.resolver';

describe('AdminCampaignsResolver (ADM-34)', () => {
  const campaigns = {
    list: jest.fn(),
    get: jest.fn(),
    audienceSize: jest.fn(),
    preview: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    testSend: jest.fn(),
    schedule: jest.fn(),
    cancel: jest.fn(),
  };
  const admin = { id: 'admin-1' } as StaffPrincipal;
  const meta = { ip: '203.0.113.7', userAgent: 'jest' };
  const campaign = { id: 'c1' };
  let resolver: AdminCampaignsResolver;

  beforeEach(async () => {
    const module = await createTestingModule(
      [AdminCampaignsResolver],
      [
        { token: CampaignsService, useValue: campaigns },
        { token: CampaignReaderService, useValue: campaigns },
        { token: CampaignAudienceService, useValue: campaigns },
        { token: CampaignPreviewService, useValue: campaigns },
      ],
    );
    resolver = module.get(AdminCampaignsResolver);
  });

  it('ADM-34: lists and reads campaigns', async () => {
    const page = { data: [campaign], pageInfo: {} };
    campaigns.list.mockResolvedValue(page);
    campaigns.get.mockResolvedValue(campaign);
    await expect(resolver.adminCampaigns({ first: 10 } as never)).resolves.toBe(page);
    await expect(resolver.adminCampaign({ id: 'c1' } as never)).resolves.toEqual({ campaign });
  });

  it('MKT-8: wraps the audience size', async () => {
    campaigns.audienceSize.mockResolvedValue(42);
    await expect(
      resolver.adminCampaignAudience({ segment: CampaignSegment.ALL_OPTED_IN } as never),
    ).resolves.toEqual({ count: 42 });
    expect(campaigns.audienceSize).toHaveBeenCalledWith(CampaignSegment.ALL_OPTED_IN);
  });

  it('MKT-13: previews in the requested locale', async () => {
    campaigns.preview.mockResolvedValue({ subject: 's', html: 'h' });
    await expect(resolver.adminCampaignPreview({ id: 'c1', locale: Locale.VI } as never)).resolves.toEqual({
      subject: 's',
      html: 'h',
    });
    expect(campaigns.preview).toHaveBeenCalledWith('c1', Locale.VI);
  });

  it('MKT-7: create and update pass the admin id and client meta', async () => {
    campaigns.create.mockResolvedValue(campaign);
    campaigns.update.mockResolvedValue(campaign);
    const input = { id: 'c1', name: 'n' } as never;
    await expect(resolver.adminCreateCampaign(admin, input, meta)).resolves.toEqual({ campaign });
    await expect(resolver.adminUpdateCampaign(admin, input, meta)).resolves.toEqual({ campaign });
    expect(campaigns.create).toHaveBeenCalledWith('admin-1', input, meta);
    expect(campaigns.update).toHaveBeenCalledWith('admin-1', 'c1', input, meta);
  });

  it('MKT-11, MKT-13: test send, schedule and cancel pass the admin id and client meta', async () => {
    const at = new Date('2026-03-16T09:00:00Z');
    campaigns.testSend.mockResolvedValue(true);
    campaigns.schedule.mockResolvedValue(campaign);
    campaigns.cancel.mockResolvedValue(campaign);
    await expect(
      resolver.adminTestSendCampaign(admin, { id: 'c1', locale: Locale.EN } as never, meta),
    ).resolves.toEqual({ ok: true });
    await expect(
      resolver.adminScheduleCampaign(admin, { id: 'c1', scheduledAt: at } as never, meta),
    ).resolves.toEqual({ campaign });
    await expect(resolver.adminCancelCampaign(admin, { id: 'c1' } as never, meta)).resolves.toEqual({
      campaign,
    });
    expect(campaigns.testSend).toHaveBeenCalledWith('admin-1', 'c1', Locale.EN, meta);
    expect(campaigns.schedule).toHaveBeenCalledWith('admin-1', 'c1', at, meta);
    expect(campaigns.cancel).toHaveBeenCalledWith('admin-1', 'c1', meta);
  });
});
