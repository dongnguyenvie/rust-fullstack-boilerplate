import { PRODUCT_TIME_ZONE, TOP_PICKS } from '@repo/core';
import { CRON_TIME_ZONE, SCHEDULES } from './schedules';
import { QUEUES } from './queues';

describe('SCHEDULES', () => {
  it('ENG-486: the zone of every new schedule is pinned to UTC', () => {
    expect(CRON_TIME_ZONE).toBe('UTC');
    for (const s of SCHEDULES.filter((s) => s.queue === QUEUES.housekeeping.name))
      expect(s.tz).toBeUndefined();
  });

  it('ENG-486: the schedulers shipped before @jobs keep their ids', () => {
    const ids = SCHEDULES.map((s) => s.schedulerId);
    expect(ids).toEqual(expect.arrayContaining(['discovery-top-picks-daily', 'metrics-daily']));
  });

  it('DIS-120: Top Picks run daily at 04:00 in the product zone; ADM-41: metrics at 00:30', () => {
    const byId = (id: string) => SCHEDULES.find((s) => s.schedulerId === id);
    expect(byId('discovery-top-picks-daily')).toEqual({
      queue: QUEUES.discovery.name,
      schedulerId: 'discovery-top-picks-daily',
      job: QUEUES.discovery.jobs.topPicks,
      pattern: `0 ${TOP_PICKS.refreshHour} * * *`,
      tz: TOP_PICKS.timeZone,
      data: {},
    });
    expect(byId('metrics-daily')).toMatchObject({ pattern: '0 30 0 * * *', tz: PRODUCT_TIME_ZONE, data: {} });
  });

  it('ENG-486: scheduler ids are unique and every job is a name of its lane', () => {
    const ids = SCHEDULES.map((s) => s.schedulerId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SCHEDULES) {
      const lane = Object.values(QUEUES).find((q) => q.name === s.queue);
      expect(Object.values(lane?.jobs ?? {})).toContain(s.job);
    }
  });
});
