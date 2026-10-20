import {
  DAY_MS,
  PRODUCT_TIME_ZONE,
  addCalendarDays,
  addDays,
  ageOn,
  calendarDateRange,
  calendarDaysBetween,
  dateOnlyFromDate,
  dateOnlyToDate,
  isTimeZone,
  safeZone,
  todayInTimeZone,
} from '@repo/core';

/** The API's per-local-day limits (ENG-89) rest on these `@repo/core` helpers. */
describe('@repo/core day boundaries', () => {
  describe('todayInTimeZone', () => {
    it('ENG-89: the product zone is Asia/Ho_Chi_Minh', () => {
      expect(PRODUCT_TIME_ZONE).toBe('Asia/Ho_Chi_Minh');
    });

    it('ENG-89: Ho Chi Minh (UTC+7) turns the day at 17:00 UTC, UTC at midnight', () => {
      const before = new Date('2026-03-15T16:59:59.999Z');
      const after = new Date('2026-03-15T17:00:00.000Z');
      expect(todayInTimeZone('Asia/Ho_Chi_Minh', before)).toBe('2026-03-15');
      expect(todayInTimeZone('Asia/Ho_Chi_Minh', after)).toBe('2026-03-16');
      expect(todayInTimeZone('UTC', after)).toBe('2026-03-15');
      expect(todayInTimeZone('UTC', new Date('2026-03-16T00:00:00.000Z'))).toBe('2026-03-16');
    });

    it('ENG-89: follows DST in America/New_York (UTC-5 in winter, UTC-4 in summer)', () => {
      // Winter: local midnight is 05:00 UTC.
      expect(todayInTimeZone('America/New_York', new Date('2026-01-10T04:59:59Z'))).toBe('2026-01-09');
      expect(todayInTimeZone('America/New_York', new Date('2026-01-10T05:00:00Z'))).toBe('2026-01-10');
      // Summer: local midnight is 04:00 UTC.
      expect(todayInTimeZone('America/New_York', new Date('2026-07-10T03:59:59Z'))).toBe('2026-07-09');
      expect(todayInTimeZone('America/New_York', new Date('2026-07-10T04:00:00Z'))).toBe('2026-07-10');
    });

    it('ENG-89: the DST switch day still has one date across its 23 hours', () => {
      // 2026-03-08 is the spring-forward day in New York: 05:00Z to 04:00Z next day.
      expect(todayInTimeZone('America/New_York', new Date('2026-03-08T05:00:00Z'))).toBe('2026-03-08');
      expect(todayInTimeZone('America/New_York', new Date('2026-03-09T03:59:59Z'))).toBe('2026-03-08');
      expect(todayInTimeZone('America/New_York', new Date('2026-03-09T04:00:00Z'))).toBe('2026-03-09');
    });

    it('throws for an unknown zone (stored zones go through safeZone first)', () => {
      expect(() => todayInTimeZone('Mars/Olympus', new Date())).toThrow();
    });
  });

  describe('safeZone / isTimeZone', () => {
    it('ENG-89: an unknown, empty or null stored zone falls back to UTC', () => {
      expect(safeZone('Mars/Olympus')).toBe('UTC');
      expect(safeZone('')).toBe('UTC');
      expect(safeZone(null)).toBe('UTC');
      expect(safeZone(undefined)).toBe('UTC');
      expect(safeZone('nope', PRODUCT_TIME_ZONE)).toBe(PRODUCT_TIME_ZONE);
    });

    it('ENG-89: a known zone is kept', () => {
      expect(safeZone('Asia/Ho_Chi_Minh')).toBe('Asia/Ho_Chi_Minh');
      expect(isTimeZone('America/New_York')).toBe(true);
      expect(isTimeZone('Mars/Olympus')).toBe(false);
      expect(isTimeZone('')).toBe(false);
    });
  });

  describe('calendar arithmetic', () => {
    it('ENG-90: addCalendarDays crosses month, year and leap-day boundaries', () => {
      expect(addCalendarDays('2026-01-31', 1)).toBe('2026-02-01');
      expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01');
      expect(addCalendarDays('2028-02-28', 1)).toBe('2028-02-29');
      expect(addCalendarDays('2026-02-28', 1)).toBe('2026-03-01');
      expect(addCalendarDays('2026-03-01', -1)).toBe('2026-02-28');
    });

    it('ENG-90: addCalendarDays refuses fractional days and invalid dates', () => {
      expect(() => addCalendarDays('2026-01-01', 1.5)).toThrow(RangeError);
      expect(() => addCalendarDays('2026-02-30', 1)).toThrow(RangeError);
    });

    it('ENG-90: calendarDaysBetween counts whole days, unaffected by DST', () => {
      expect(calendarDaysBetween('2026-03-01', '2026-03-31')).toBe(30);
      expect(calendarDaysBetween('2026-03-08', '2026-03-09')).toBe(1);
      expect(calendarDaysBetween('2026-03-10', '2026-03-01')).toBe(-9);
      expect(calendarDaysBetween('2028-02-28', '2028-03-01')).toBe(2);
    });

    it('ENG-90: calendarDateRange is inclusive and empty when reversed', () => {
      expect(calendarDateRange('2026-02-27', '2026-03-01')).toEqual([
        '2026-02-27',
        '2026-02-28',
        '2026-03-01',
      ]);
      expect(calendarDateRange('2026-03-02', '2026-03-01')).toEqual([]);
    });

    it('ENG-90: addDays moves an instant by n × 24 h', () => {
      const start = new Date('2026-03-07T12:00:00Z');
      expect(addDays(start, 2).getTime() - start.getTime()).toBe(2 * DAY_MS);
      expect(addDays(start, -1).toISOString()).toBe('2026-03-06T12:00:00.000Z');
    });

    it('ENG-90: dateOnly adapters anchor on UTC midnight', () => {
      expect(dateOnlyToDate('2026-03-15').toISOString()).toBe('2026-03-15T00:00:00.000Z');
      expect(dateOnlyFromDate(new Date('2026-03-15T00:00:00.000Z'))).toBe('2026-03-15');
      expect(() => dateOnlyFromDate(new Date('2026-03-15T07:00:00.000Z'))).toThrow(RangeError);
    });
  });

  describe('ageOn', () => {
    it('counts whole years, turning on the birthday itself', () => {
      expect(ageOn('2000-03-15', new Date('2026-03-14T23:59:59Z'))).toBe(25);
      expect(ageOn('2000-03-15', new Date('2026-03-15T00:00:00Z'))).toBe(26);
    });

    it('a 29 February birthday turns on 1 March in common years', () => {
      expect(ageOn('2008-02-29', new Date('2026-02-28T12:00:00Z'))).toBe(17);
      expect(ageOn('2008-02-29', new Date('2026-03-01T00:00:00Z'))).toBe(18);
      expect(ageOn('2008-02-29', new Date('2028-02-29T00:00:00Z'))).toBe(20);
    });

    it('uses the UTC calendar day of now', () => {
      // 23:30 UTC on the day before the birthday is already the birthday in Ho Chi Minh, not in UTC.
      expect(ageOn('2000-03-15', new Date('2026-03-14T23:30:00Z'))).toBe(25);
    });

    it('is negative for a future birthday and refuses an invalid date', () => {
      expect(ageOn('2030-01-01', new Date('2026-03-15T00:00:00Z'))).toBeLessThan(0);
      expect(() => ageOn('2000-02-30', new Date())).toThrow(RangeError);
    });
  });
});
