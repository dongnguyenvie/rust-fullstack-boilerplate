import { createRedisServiceFake, createTestingModule, useFixedClock, useRealClock } from '@test/index';
import { RedisService } from '@core/redis/redis.service';
import { SwipeAllowanceService } from './swipe-allowance.service';

describe('SwipeAllowanceService', () => {
  let service: SwipeAllowanceService;

  beforeEach(async () => {
    const module = await createTestingModule([SwipeAllowanceService], [{ token: RedisService, useValue: createRedisServiceFake() }]);
    service = module.get(SwipeAllowanceService);
  });

  afterEach(useRealClock);

  it('reserves super likes until the local day allowance is used (DIS-40)', async () => {
    const { now } = useFixedClock();
    expect(await service.reserveSuperLike('u1', 'Asia/Ho_Chi_Minh', 2, now())).toBe(true);
    expect(await service.reserveSuperLike('u1', 'Asia/Ho_Chi_Minh', 2, now())).toBe(true);
    expect(await service.reserveSuperLike('u1', 'Asia/Ho_Chi_Minh', 2, now())).toBe(false);
  });

  it('counts each member separately', async () => {
    const { now } = useFixedClock();
    await service.reserveSuperLike('u1', 'UTC', 1, now());
    expect(await service.reserveSuperLike('u2', 'UTC', 1, now())).toBe(true);
  });

  it('refuses a like past the limit with the time the window frees up (DIS-31)', async () => {
    const { now } = useFixedClock();
    expect(await service.reserveLike('u1', 'a', 1, now())).toBeNull();
    const resetsAt = await service.reserveLike('u1', 'b', 1, now());
    expect(resetsAt).toBeInstanceOf(Date);
    expect(resetsAt!.getTime()).toBeGreaterThan(now().getTime());
  });
});
