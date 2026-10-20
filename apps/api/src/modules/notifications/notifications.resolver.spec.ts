import { DevicePlatform } from '@repo/core';
import { NotificationsResolver } from './notifications.resolver';
import type { NotificationsService } from './notifications.service';

jest.mock('./notifications.service', () => ({ NotificationsService: class {} }));

describe('NotificationsResolver', () => {
  const user = { id: 'u1', sessionId: 's1' };
  const prefs = { newMatch: true, newMessage: false, superLike: true, accountUpdates: true };
  let resolver: NotificationsResolver;
  let notifications: Record<
    'registerPushToken' | 'unregisterPushToken' | 'preferences' | 'updatePreferences',
    jest.Mock
  >;

  beforeEach(() => {
    notifications = {
      registerPushToken: jest.fn().mockResolvedValue(true),
      unregisterPushToken: jest.fn().mockResolvedValue(true),
      preferences: jest.fn().mockResolvedValue(prefs),
      updatePreferences: jest.fn().mockResolvedValue(prefs),
    };
    // Thin: the guards are wired by MemberGuard() and covered with the auth module.
    resolver = new NotificationsResolver(notifications as unknown as NotificationsService);
  });

  it('NTF-7: registerPushToken passes the signed-in member and returns { ok }', async () => {
    const input = { token: 'ExponentPushToken[x]', deviceId: 'd1', platform: DevicePlatform.IOS };
    await expect(resolver.registerPushToken(user, input)).resolves.toEqual({ ok: true });
    expect(notifications.registerPushToken).toHaveBeenCalledWith(
      'u1',
      'ExponentPushToken[x]',
      'd1',
      DevicePlatform.IOS,
    );
  });

  it('unregisterPushToken returns { ok }', async () => {
    await expect(resolver.unregisterPushToken(user, { token: 'ExponentPushToken[x]' })).resolves.toEqual({
      ok: true,
    });
    expect(notifications.unregisterPushToken).toHaveBeenCalledWith('u1', 'ExponentPushToken[x]');
  });

  it('NTF-13: notificationPreferences and updateNotificationPreferences return { preferences }', async () => {
    await expect(resolver.notificationPreferences(user)).resolves.toEqual({ preferences: prefs });
    const input = { newMessage: false };
    await expect(resolver.updateNotificationPreferences(user, input)).resolves.toEqual({
      preferences: prefs,
    });
    expect(notifications.updatePreferences).toHaveBeenCalledWith('u1', input);
  });
});
