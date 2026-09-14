import {
  addCalendarDays,
  addCalendarMonths,
  calendarDateRange,
  calendarDaysBetween,
  dateOnlyFromDate,
  dateOnlyToDate,
  instantDateInZone,
  todayInTimeZone,
} from '@repo/core';

export {
  DATE_ONLY_FORMAT,
  dayjs,
  isValidDateOnly,
  dateOnlyFromDate as toDateOnly,
  dateOnlyToDate as fromDateOnly,
  timeOnlyFromDate as readTimeOnly,
  timeOnlyToDate as fromTimeOnly,
  instantDateInZone,
} from '@repo/core';

/** Explicit UTC reporting date. */
export function startOfUtcDay(value: Date | string = new Date()): Date {
  const date =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : instantDateInZone(value, 'UTC');
  return dateOnlyToDate(date);
}

export function todayInZone(timeZone: string): string {
  return todayInTimeZone(timeZone);
}

export function addDays(value: Date | string, days: number): Date {
  return dateOnlyToDate(addCalendarDays(dateOnlyFromDate(value), days));
}

export function addMonths(value: Date | string, months: number): Date {
  return dateOnlyToDate(addCalendarMonths(dateOnlyFromDate(value), months));
}

export function daysBetween(from: Date | string, to: Date | string): number {
  return calendarDaysBetween(dateOnlyFromDate(from), dateOnlyFromDate(to));
}

export function eachDateOnly(from: Date | string, to: Date | string): string[] {
  return calendarDateRange(dateOnlyFromDate(from), dateOnlyFromDate(to));
}
