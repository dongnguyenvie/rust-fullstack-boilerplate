import { MAX_MEMBER_AGE, MIN_MEMBER_AGE } from '@repo/core';

/** PRO-4: birthdays older than this are refused (`INVALID_BIRTHDAY`). */
export const MAX_AGE = MAX_MEMBER_AGE;
/** P1.1 */
export const MIN_AGE = MIN_MEMBER_AGE;

/** A picker date as the calendar date the member chose (`YYYY-MM-DD`). */
export function toCalendarDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Age in whole years on today's UTC date, as the API computes it (P1.1). */
export function ageOn(birthday: Date, now = new Date()): number {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  let age = y - birthday.getFullYear();
  if (m < birthday.getMonth() || (m === birthday.getMonth() && d < birthday.getDate())) age -= 1;
  return age;
}

/** Bounds and starting value for the birthday picker. */
export function birthdayPickerRange(now = new Date()) {
  const yearsAgo = (years: number) => new Date(now.getFullYear() - years, now.getMonth(), now.getDate());
  return { minimumDate: yearsAgo(MAX_AGE), maximumDate: now, initial: yearsAgo(25) };
}
