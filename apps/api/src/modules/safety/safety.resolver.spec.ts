import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { MemberPrincipal } from '@core/auth/principals';
import { MemberAuthGuard } from '@core/guards/member-auth.guard';
import { createTestingModule } from '@test/index';
import { SafetyResolver } from './safety.resolver';
import { SafetyService } from './safety.service';
import { ContactBlocksService } from './services/contact-blocks.service';

describe('SafetyResolver', () => {
  const safety = { block: jest.fn(), report: jest.fn(), reportableContacts: jest.fn() };
  const contacts = { blockConfig: jest.fn(), summary: jest.fn(), sync: jest.fn(), removeAll: jest.fn() };
  const member = { id: 'user-1' } as MemberPrincipal;
  let resolver: SafetyResolver;

  beforeEach(async () => {
    const module = await createTestingModule(
      [SafetyResolver],
      [
        { token: SafetyService, useValue: safety },
        { token: ContactBlocksService, useValue: contacts },
      ],
    );
    resolver = module.get(SafetyResolver);
  });

  it('SAF-7: blockUser answers `ok` for the signed-in blocker', async () => {
    safety.block.mockResolvedValue(true);
    await expect(resolver.blockUser(member, { userId: 'other' })).resolves.toEqual({ ok: true });
    expect(safety.block).toHaveBeenCalledWith('user-1', 'other');
  });

  it('SAF-14: reportUser answers only `ok`', async () => {
    const input = { userId: 'other', reason: 'SPAM', context: 'PROFILE' } as never;
    safety.report.mockResolvedValue(true);
    await expect(resolver.reportUser(member, input)).resolves.toEqual({ ok: true });
    expect(safety.report).toHaveBeenCalledWith('user-1', input);
  });

  it('SAF-13: reportableContacts wraps the list in `contacts`', async () => {
    safety.reportableContacts.mockResolvedValue([{ userId: 'other' }]);
    await expect(resolver.reportableContacts(member)).resolves.toEqual({ contacts: [{ userId: 'other' }] });
  });

  it('SAF-49, SAF-52, SAF-55: contact block config, summary, sync and remove all', async () => {
    contacts.blockConfig.mockReturnValue({ pepper: 'p', pepperVersion: '1', maxHashes: 5000 });
    expect(resolver.contactBlockConfig()).toEqual({ pepper: 'p', pepperVersion: '1', maxHashes: 5000 });
    contacts.summary.mockResolvedValue({ count: 2 });
    await expect(resolver.contactBlocks(member)).resolves.toEqual({ summary: { count: 2 } });
    const input = { pepperVersion: '1', hashes: [] };
    contacts.sync.mockResolvedValue({ count: 0 });
    await expect(resolver.syncContactBlocks(member, input as never)).resolves.toEqual({
      summary: { count: 0 },
    });
    expect(contacts.sync).toHaveBeenCalledWith('user-1', input);
    contacts.removeAll.mockResolvedValue(true);
    await expect(resolver.removeAllContactBlocks(member)).resolves.toEqual({ ok: true });
    expect(contacts.removeAll).toHaveBeenCalledWith('user-1');
  });

  it('ENG-69: every operation is a member operation', () => {
    const ops = [
      'blockUser',
      'reportUser',
      'reportableContacts',
      'contactBlockConfig',
      'contactBlocks',
      'syncContactBlocks',
      'removeAllContactBlocks',
    ] as const;
    for (const op of ops)
      expect(Reflect.getMetadata(GUARDS_METADATA, SafetyResolver.prototype[op])).toContain(MemberAuthGuard);
  });
});
