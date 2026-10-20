import { ErrorCode, SupportCategory } from '@repo/core';
import type { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { hashToMd5 } from '@core/utils/hash';
import { AdminSupportResolver } from './support-admin.resolver';
import { SupportResolver } from './support.resolver';
import type { SupportService } from './support.service';

describe('support resolvers', () => {
  const support = {
    submit: jest.fn(),
    createScreenshotUpload: jest.fn(),
    confirmScreenshotUpload: jest.fn(),
    list: jest.fn(),
    close: jest.fn(),
  };
  const limiter = { consume: jest.fn(), retryAfter: jest.fn() };
  const member = { id: 'member-1' } as never;
  const staff = { id: 'staff-1' } as never;
  const meta = { ip: '203.0.113.8', userAgent: 'jest' };
  const input = { category: SupportCategory.BUG, message: 'The app crashes on open' };
  // Constructed directly: compiling them in a module would build their route guards.
  const resolver = new SupportResolver(
    support as unknown as SupportService,
    limiter as unknown as RateLimiterService,
  );
  const admin = new AdminSupportResolver(support as unknown as SupportService);

  describe('submitSupportRequest (APP-18)', () => {
    it('limits a member to 5 a day by member id and passes the id on', async () => {
      limiter.consume.mockResolvedValue(true);
      support.submit.mockResolvedValue({ id: 's1' });

      await expect(resolver.submitSupportRequest(member, input, meta)).resolves.toEqual({
        request: { id: 's1' },
      });

      expect(limiter.consume).toHaveBeenCalledWith(
        `rl:support.submit:${hashToMd5('user:member-1')}`,
        5,
        24 * 60 * 60,
      );
      expect(support.submit).toHaveBeenCalledWith('member-1', input);
    });

    it('limits a signed-out visitor by IP and submits without a user', async () => {
      limiter.consume.mockResolvedValue(true);
      await resolver.submitSupportRequest(undefined, input, meta);
      expect(limiter.consume).toHaveBeenCalledWith(
        `rl:support.submit:${hashToMd5('ip:203.0.113.8')}`,
        5,
        86400,
      );
      expect(support.submit).toHaveBeenCalledWith(null, input);
    });

    it('refuses the 6th with RATE_LIMITED and retryAfterSeconds, storing nothing', async () => {
      limiter.consume.mockResolvedValue(false);
      limiter.retryAfter.mockResolvedValue(3600);
      await expect(resolver.submitSupportRequest(member, input, meta)).rejects.toMatchObject({
        code: ErrorCode.RATE_LIMITED,
        response: expect.objectContaining({ retryAfterSeconds: 3600 }),
      });
      expect(support.submit).not.toHaveBeenCalled();
    });
  });

  it('APP-20b: the screenshot ops run for the signed-in member', async () => {
    support.createScreenshotUpload.mockResolvedValue({ uploadUrl: 'u' });
    const upload = { filename: 'a.png', contentType: 'image/png', fileSize: 10 };
    await expect(resolver.createSupportScreenshotUpload(member, upload)).resolves.toEqual({
      upload: { uploadUrl: 'u' },
    });
    expect(support.createScreenshotUpload).toHaveBeenCalledWith('member-1', upload);

    support.confirmScreenshotUpload.mockResolvedValue({ id: 'f1' });
    await expect(resolver.confirmSupportScreenshotUpload(member, { id: 'f1' })).resolves.toEqual({
      file: { id: 'f1' },
    });
    expect(support.confirmScreenshotUpload).toHaveBeenCalledWith('member-1', 'f1');
  });

  it('APP-19: the admin inbox lists and closes with the staff id and client meta', async () => {
    support.list.mockResolvedValue('page');
    await expect(admin.adminSupportRequests({ first: 25 })).resolves.toBe('page');
    support.close.mockResolvedValue({ id: 's1' });
    const close = { id: 's1', note: 'done' };
    await expect(admin.adminCloseSupportRequest(staff, close, meta)).resolves.toEqual({
      request: { id: 's1' },
    });
    expect(support.close).toHaveBeenCalledWith('staff-1', close, meta);
  });
});
