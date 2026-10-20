import { ageOn, DATE_ONLY_FORMAT, dayjs, MAX_MEMBER_AGE } from '@repo/core';

/** A picker date as the calendar date the member chose (`YYYY-MM-DD`). The picker works in local time. */
export function toCalendarDate(date: Date): string {
  return dayjs(date).format(DATE_ONLY_FORMAT);
}

/** Age of a picked date, by the same rule as the API (P1.1). */
export function ageOfPicked(birthday: Date, now = new Date()): number {
  return ageOn(toCalendarDate(birthday), now);
}

/**
 * Bounds and starting value for the birthday picker. "Today" is the UTC calendar day the age rule
 * counts, shown as a local date, so the picker never allows a date the age check reads differently.
 */
export function birthdayPickerRange(now = new Date()) {
  const today = new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const yearsAgo = (years: number) =>
    new Date(today.getFullYear() - years, today.getMonth(), today.getDate());
  return { minimumDate: yearsAgo(MAX_MEMBER_AGE), maximumDate: today, initial: yearsAgo(25) };
}
