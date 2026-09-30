import type { TFunction } from 'i18next';
import i18n from 'i18next';

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Local calendar day, for day separators. */
export function dayKey(iso: string): number {
  return startOfDay(new Date(iso));
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });
}

/** List row time (CHA-22): today a time, this week a weekday, older a date. */
export function rowTimeLabel(iso: string): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY_MS);
  if (days <= 0) return timeLabel(iso);
  if (days < 7) return date.toLocaleDateString(i18n.language, { weekday: 'short' });
  return date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });
}

/** Day separator in the chat: Today, Yesterday, else the full date. */
export function dayLabel(iso: string, t: TFunction): string {
  const days = Math.round((startOfDay(new Date()) - dayKey(iso)) / DAY_MS);
  if (days <= 0) return t('chat.today');
  if (days === 1) return t('chat.yesterday');
  return new Date(iso).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** CHA-20: exact up to 99, then "99+". */
export function unreadLabel(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/** Voice note length or time left (CHA-83): m:ss. */
export function durationLabel(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
