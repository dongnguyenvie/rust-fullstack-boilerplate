import { Injectable } from '@nestjs/common';
import {
  fillIcebreaker,
  ICEBREAKER_DETAILS,
  ICEBREAKER_GENERIC,
  ICEBREAKER_INTERESTS,
  ICEBREAKER_SHARED_PREFIX,
  isInterest,
  type IcebreakerLocale,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { CHAT_LIMITS } from '../chats.constants';
import type { Icebreaker } from '../dtos/chat.dto';

const LOCALES: IcebreakerLocale[] = ['en', 'vi'];

type Source = 'shared' | 'detail' | 'interest' | 'generic';

/** CHA-51: at most this many interest-based suggestions in one set. */
const MAX_INTEREST_BASED = 2;

/** FNV-1a, then mulberry32: a stable pseudo-random sequence per (conversation, viewer) (CHA-53). */
function seededRandom(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Suggested openers for an empty conversation (CHA-50..55), picked from the
 * `@repo/core` catalog and filled with the pair's profiles. Stores nothing.
 */
@Injectable()
export class IcebreakersService {
  constructor(private readonly prisma: PrismaService) {}

  async suggest(
    conversationId: string,
    viewerId: string,
    otherId: string,
    locale?: string | null,
  ): Promise<Icebreaker[]> {
    const [profiles, users] = await Promise.all([
      this.prisma.profile.findMany({
        where: { userId: { in: [viewerId, otherId] } },
        select: { userId: true, interests: true, jobTitle: true, school: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: [viewerId, otherId] } },
        select: { id: true, firstName: true, locale: true },
      }),
    ]);
    const mine = profiles.find((p) => p.userId === viewerId);
    const theirs = profiles.find((p) => p.userId === otherId);
    const lang = pickLocale(locale ?? users.find((u) => u.id === viewerId)?.locale);
    const values = {
      name: users.find((u) => u.id === otherId)?.firstName,
      jobTitle: theirs?.jobTitle,
      school: theirs?.school,
    };

    const myInterests = new Set(mine?.interests ?? []);
    const theirInterests = (theirs?.interests ?? []).filter(isInterest);
    const random = seededRandom(`${conversationId}:${viewerId}`);

    const candidates: Record<Source, Icebreaker[]> = { shared: [], detail: [], interest: [], generic: [] };
    for (const interest of theirInterests) {
      const entry = ICEBREAKER_INTERESTS[interest];
      const shared = myInterests.has(interest);
      const template = shared
        ? `${ICEBREAKER_SHARED_PREFIX[lang]} ${entry.question[lang]}`
        : entry.question[lang];
      const text = fillIcebreaker(template, { ...values, interest: entry.label[lang] });
      if (text) candidates[shared ? 'shared' : 'interest'].push({ key: `interest.${interest}`, text });
    }
    for (const detail of ICEBREAKER_DETAILS) {
      const text = fillIcebreaker(detail.text[lang], values);
      if (text) candidates.detail.push({ key: detail.key, text });
    }
    for (const generic of ICEBREAKER_GENERIC) {
      const text = fillIcebreaker(generic.text[lang], values);
      if (text) candidates.generic.push({ key: generic.key, text });
    }
    const pools = {
      shared: shuffle(candidates.shared, random),
      detail: shuffle(candidates.detail, random),
      interest: shuffle(candidates.interest, random),
      generic: shuffle(candidates.generic, random),
    };

    // CHA-51: one shared interest and one detail first, then the rest in priority order.
    const picked: { source: Source; item: Icebreaker }[] = [];
    const take = (source: Source) => {
      if (picked.length >= CHAT_LIMITS.icebreakers) return false;
      const interestBased = picked.filter((p) => p.source === 'shared' || p.source === 'interest').length;
      if ((source === 'shared' || source === 'interest') && interestBased >= MAX_INTEREST_BASED) return false;
      const item = pools[source].shift();
      if (!item) return false;
      picked.push({ source, item });
      return true;
    };
    take('shared');
    take('detail');
    for (const source of ['shared', 'detail', 'interest', 'generic'] as Source[]) {
      while (take(source));
    }
    return picked.map((p) => p.item);
  }
}

function pickLocale(locale?: string | null): IcebreakerLocale {
  const short = locale?.slice(0, 2).toLowerCase();
  return LOCALES.find((l) => l === short) ?? 'en';
}
