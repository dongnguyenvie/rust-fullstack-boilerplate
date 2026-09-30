import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import type { TFunction } from 'i18next';

const HOUR_MS = 60 * 60 * 1000;
/** MAT-60: the window a new match gets. */
const WINDOW_MS = 48 * HOUR_MS;
/** MAT-64: one extend adds a day. */
const EXTEND_MS = 24 * HOUR_MS;
/** MAT-67: under this, "Expires soon" replaces the name. */
const SOON_MS = 6 * HOUR_MS;

type Expiring = { createdAt: string; expiresAt?: string | null };

export type Expiry = {
  /** Milliseconds left, 0 once due. */
  left: number;
  /** What the ring shows: time left out of 48 hours, or 72 after an extend. */
  fraction: number;
  soon: boolean;
};

/** MAT-67: null when the match never expires (it has messages, or predates MAT-60). */
export function expiryOf(match: Expiring, now: number): Expiry | null {
  if (!match.expiresAt) return null;
  const end = new Date(match.expiresAt).getTime();
  // An extended match runs longer than the base window from its creation.
  const total = end - new Date(match.createdAt).getTime() > WINDOW_MS ? WINDOW_MS + EXTEND_MS : WINDOW_MS;
  const left = Math.max(0, end - now);
  return { left, fraction: Math.min(1, left / total), soon: left < SOON_MS };
}

/** "1d 3h", "5h 20m", "12m"; rounded up to the minute so it never reads 0 while still open. */
export function formatExpiry(ms: number, t: TFunction): string {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return t('matches.expiry.days', { days, hours });
  if (hours > 0) return t('matches.expiry.hours', { hours, minutes: minutes % 60 });
  return t('matches.expiry.minutes', { minutes });
}

/** The clock for countdowns: ticks once a minute while the screen is focused and the app is in front. */
export function useMinuteClock(active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      setNow(Date.now());
      const id = setInterval(() => setNow(Date.now()), 60000);
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') setNow(Date.now());
      });
      return () => {
        clearInterval(id);
        sub.remove();
      };
    }, [active]),
  );
  return now;
}
