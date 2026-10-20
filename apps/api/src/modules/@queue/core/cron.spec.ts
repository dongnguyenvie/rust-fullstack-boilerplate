import { CRON_LOCK_TTL_S, CRON_OPTIONS, CRON_TIME_ZONE, cronLockKey } from './cron';

describe('cron', () => {
  it('ENG-103: lock keys read cron:<module>:<job>', () => {
    expect(cronLockKey('photos', 'selfie-purge')).toBe('cron:photos:selfie-purge');
  });

  it('ENG-103: the zone is pinned to UTC and runs wait for completion', () => {
    expect(CRON_TIME_ZONE).toBe('UTC');
    expect(CRON_OPTIONS).toEqual({ timeZone: 'UTC', waitForCompletion: true });
  });

  it.each([
    ['minute', 60],
    ['hour', 60 * 60],
    ['day', 24 * 60 * 60],
  ] as const)(
    'ENG-103: the %s lock TTL is shorter than its interval and longer than half of it',
    (name, intervalS) => {
      expect(CRON_LOCK_TTL_S[name]).toBeLessThan(intervalS);
      expect(CRON_LOCK_TTL_S[name]).toBeGreaterThan(intervalS / 2);
    },
  );
});
