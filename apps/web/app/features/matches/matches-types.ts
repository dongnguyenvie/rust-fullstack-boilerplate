import { HOUR_MS, MATCH_WINDOW } from '@repo/core';
import { ROUTES } from '~/core/navigation/routes';
import type { ChatMessage, MatchModel, PublicProfile } from '~/core/api/__generated__/member/models';
import type { ProfileCardData } from '~/features/profile-card';

/**
 * A match with its conversation: the match API gives the match, the chat API the conversation
 * and the last message (`null` while no message was sent, MAT-20).
 */
export type MatchItem = MatchModel & {
  conversationId: string | null;
  lastMessage: ChatMessage | null;
};

/** A public profile from the matches API in the shape the shared card renders (PRO-38b). */
export function toCard(profile: PublicProfile, superLikedYou = false): ProfileCardData {
  return {
    ...profile,
    photos: profile.photos ?? [],
    prompts: profile.prompts ?? [],
    interests: profile.interests ?? [],
    superLikedYou,
  } as ProfileCardData;
}

export function mainPhoto(profile: { photos?: { url: string }[] | null } | null | undefined): string | null {
  return profile?.photos?.[0]?.url ?? null;
}

/** A new-match tile opens the conversation when the match has one, else the match page (WEB-50). */
export function matchTileTo(item: { id: string; conversationId?: string | null }): string {
  return item.conversationId ? ROUTES.app.chatDetail(item.conversationId) : ROUTES.app.matchDetail(item.id);
}

/** MAT-26: exact up to 99, then "99+". */
export function likesCountLabel(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/** MAT-67: under 6 hours left the name gives way to "Expires soon". */
export const EXPIRES_SOON_MS = 6 * HOUR_MS;

export interface MatchExpiry {
  /** Milliseconds left, never negative. */
  leftMs: number;
  /** Time left out of the whole window (48 h, or 72 h after an extend), 0..1. */
  fraction: number;
  soon: boolean;
}

/**
 * MAT-67: the countdown for a match, or null when it never expires (no
 * `expiresAt`) or has a message (the "Messages" section never counts down).
 */
export function matchExpiry(
  match: Pick<MatchItem, 'createdAt' | 'expiresAt'> & { lastMessage?: unknown },
  now: number,
): MatchExpiry | null {
  if (!match.expiresAt || match.lastMessage) return null;
  const expiresAt = new Date(match.expiresAt).getTime();
  const span = expiresAt - new Date(match.createdAt).getTime();
  const total =
    span > MATCH_WINDOW.durationMs
      ? MATCH_WINDOW.durationMs + MATCH_WINDOW.extendMs
      : MATCH_WINDOW.durationMs;
  const leftMs = Math.max(0, expiresAt - now);
  return { leftMs, fraction: Math.min(1, leftMs / total), soon: leftMs < EXPIRES_SOON_MS };
}

/** "1d 3h", "5h 20m" or "12m" as i18n key and params (keys under `matches.expiry.time`). */
export function timeLeftParts(leftMs: number): { key: string; params: Record<string, number> } {
  const minutes = Math.max(1, Math.ceil(leftMs / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return { key: 'matches.expiry.time.daysHours', params: { days, hours } };
  if (hours > 0) return { key: 'matches.expiry.time.hoursMinutes', params: { hours, minutes: minutes % 60 } };
  return { key: 'matches.expiry.time.minutes', params: { minutes } };
}

/** What the "It's a match" screen shows (MAT-10). */
export interface ItsAMatch {
  matchId: string;
  conversationId: string | null;
  isSuperLike: boolean;
  other: ProfileCardData;
}

declare module '~/core/events/app-events' {
  interface AppEvents {
    /** A swipe made a match (MAT-10): the "It's a match" dialog shows it. */
    'match.found': ItsAMatch;
  }
}
