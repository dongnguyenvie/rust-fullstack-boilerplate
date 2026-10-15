import { ageOn } from '@repo/core';

/** Age from a `YYYY-MM-DD` birthday, on today's date (P1.1). */
export function ageFromBirthday(birthday: string | null | undefined): number | null {
  return birthday ? ageOn(birthday) : null;
}
