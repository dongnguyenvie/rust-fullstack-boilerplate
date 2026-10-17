import { NoopBanListChecker } from './ban-list.checker';

describe('NoopBanListChecker', () => {
  it('bans nobody until moderation binds the real checker', async () => {
    await expect(new NoopBanListChecker().isBanned()).resolves.toBe(false);
  });
});
