import { createPrismaMock, createTestingModule, type PrismaMock } from '@test/index';
import { PrismaService } from '@core/prisma/prisma.service';
import { IcebreakersService } from './icebreakers.service';

const ME = 'user-1';
const OTHER = 'user-2';

describe('IcebreakersService (CHA-50..55)', () => {
  let service: IcebreakersService;
  let prisma: PrismaMock;

  function pair(
    o: {
      mine?: string[];
      theirs?: string[];
      jobTitle?: string | null;
      school?: string | null;
      locale?: string;
    } = {},
  ) {
    prisma.profile.findMany.mockResolvedValue([
      { userId: ME, interests: o.mine ?? [], jobTitle: null, school: null },
      { userId: OTHER, interests: o.theirs ?? [], jobTitle: o.jobTitle ?? null, school: o.school ?? null },
    ] as never);
    prisma.user.findMany.mockResolvedValue([
      { id: ME, firstName: 'Me', locale: o.locale ?? 'en' },
      { id: OTHER, firstName: 'Lan', locale: 'en' },
    ] as never);
  }

  const keys = (items: { key: string }[]) => items.map((i) => i.key);

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [IcebreakersService],
      [{ token: PrismaService, useValue: prisma }],
    );
    service = module.get(IcebreakersService);
  });

  it('CHA-50: offers three suggestions, generic ones when the profiles give nothing', async () => {
    pair();
    const items = await service.suggest('c1', ME, OTHER);
    expect(items).toHaveLength(3);
    expect(keys(items).every((k) => k.startsWith('generic.'))).toBe(true);
    expect(new Set(keys(items)).size).toBe(3);
  });

  it('CHA-51, CHA-52: a shared interest comes first with the "We both like" prefix, then a profile detail', async () => {
    pair({ mine: ['coffee'], theirs: ['coffee', 'travel', 'hiking', 'yoga'], jobTitle: 'nurse' });
    const items = await service.suggest('c1', ME, OTHER);
    expect(items[0]).toEqual({
      key: 'interest.coffee',
      text: "We both like coffee! What's your go-to coffee order?",
    });
    expect(items[1]).toEqual({ key: 'detail.job', text: 'What do you enjoy most about being a nurse?' });
    expect(items).toHaveLength(3);
  });

  it('CHA-51: at most 2 interest-based suggestions', async () => {
    pair({ mine: ['coffee', 'travel'], theirs: ['coffee', 'travel', 'hiking', 'yoga', 'gym'] });
    const items = await service.suggest('c1', ME, OTHER);
    expect(keys(items).filter((k) => k.startsWith('interest.'))).toHaveLength(2);
    expect(keys(items).filter((k) => k.startsWith('generic.'))).toHaveLength(1);
  });

  it('CHA-52: a detail template without its value is skipped', async () => {
    pair({ school: 'RMIT' });
    const items = await service.suggest('c1', ME, OTHER);
    expect(keys(items)).toContain('detail.school');
    expect(keys(items)).not.toContain('detail.job');
  });

  it('CHA-53: the pick is stable per (conversation, viewer)', async () => {
    pair({ theirs: ['travel', 'hiking', 'camping', 'beach', 'gym', 'running'] });
    const first = await service.suggest('c1', ME, OTHER);
    expect(await service.suggest('c1', ME, OTHER)).toEqual(first);
    const elsewhere = await Promise.all(['c2', 'c3', 'c4', 'c5'].map((c) => service.suggest(c, ME, OTHER)));
    expect(elsewhere.some((items) => JSON.stringify(items) !== JSON.stringify(first))).toBe(true);
  });

  it('CHA-54: the locale argument wins, then the stored locale, else EN', async () => {
    pair({ mine: ['coffee'], theirs: ['coffee'], locale: 'vi' });
    expect((await service.suggest('c1', ME, OTHER))[0]?.text).toMatch(/^Hai mình đều thích cà phê!/);
    expect((await service.suggest('c1', ME, OTHER, 'en'))[0]?.text).toMatch(/^We both like coffee!/);
    pair({ mine: ['coffee'], theirs: ['coffee'], locale: 'fr-FR' });
    expect((await service.suggest('c1', ME, OTHER))[0]?.text).toMatch(/^We both like coffee!/);
  });

  it('ignores interests that are not in the catalog', async () => {
    pair({ mine: ['not-a-thing'], theirs: ['not-a-thing'] });
    expect(keys(await service.suggest('c1', ME, OTHER)).some((k) => k.startsWith('interest.'))).toBe(false);
  });
});
