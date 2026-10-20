import { NotificationType } from './notifications.constants';
import { normalizeLocale, pushText } from './notifications.strings';

describe('notifications.strings', () => {
  it('normalizeLocale: vi stays vi, anything else is EN (default locale)', () => {
    expect(normalizeLocale('vi')).toBe('vi');
    expect(normalizeLocale('en')).toBe('en');
    expect(normalizeLocale('fr')).toBe('en');
    expect(normalizeLocale(null)).toBe('en');
    expect(normalizeLocale(undefined)).toBe('en');
  });

  describe.each([
    [
      'en' as const,
      {
        match: { title: "It's a match!", body: 'You and Lan liked each other.' },
        superLike: { title: 'Someone super liked you!', body: 'Open Heart Flint to see.' },
        expiring: { title: 'Your match is expiring', body: 'Say hi to Lan before your match ends.' },
        call: 'Incoming video call',
        missed: 'Missed video call',
        approved: "You're verified!",
        rejected: "We couldn't verify you",
        photo: '📷 Photo',
        collapsed: 'Sent 3 messages',
        someone: 'Someone',
      },
    ],
    [
      'vi' as const,
      {
        match: { title: 'Bạn có một match mới!', body: 'Bạn và Lan đã thích nhau.' },
        superLike: { title: 'Có người vừa Super Like bạn!', body: 'Mở Heart Flint để xem.' },
        expiring: { title: 'Match của bạn sắp hết hạn', body: 'Hãy chào Lan trước khi match kết thúc.' },
        call: 'Cuộc gọi video đến',
        missed: 'Cuộc gọi video nhỡ',
        approved: 'Bạn đã được xác minh!',
        rejected: 'Chưa thể xác minh bạn',
        photo: '📷 Ảnh',
        collapsed: 'Đã gửi 3 tin nhắn',
        someone: 'Ai đó',
      },
    ],
  ])('%s', (locale, s) => {
    it('new_match names the other member', () => {
      expect(pushText(NotificationType.NEW_MATCH, locale, { name: 'Lan' })).toEqual(s.match);
    });

    it('new_message: sender as title, preview as body; a photo has a fixed body', () => {
      expect(pushText(NotificationType.NEW_MESSAGE, locale, { name: 'Lan', text: 'hello' })).toEqual({
        title: 'Lan',
        body: 'hello',
      });
      expect(pushText(NotificationType.NEW_MESSAGE, locale, { name: 'Lan', text: null })).toEqual({
        title: 'Lan',
        body: s.photo,
      });
      expect(pushText(NotificationType.NEW_MESSAGE, locale, { name: 'Lan', text: '   ' })).toEqual({
        title: 'Lan',
        body: s.photo,
      });
    });

    it('NTF-3: more than one message in the window gives the collapsed form', () => {
      expect(
        pushText(NotificationType.NEW_MESSAGE, locale, { name: 'Lan', text: 'hello', count: 3 }),
      ).toEqual({ title: 'Lan', body: s.collapsed });
    });

    it('DIS-42: the super like text never carries a name', () => {
      const text = pushText(NotificationType.SUPER_LIKE, locale, { name: 'Lan' });
      expect(text).toEqual(s.superLike);
      expect(JSON.stringify(text)).not.toContain('Lan');
    });

    it('MAT-65: match_expiring names the other member', () => {
      expect(pushText(NotificationType.MATCH_EXPIRING, locale, { name: 'Lan' })).toEqual(s.expiring);
    });

    it('CHA-116 / CHA-117: call pushes carry the caller name', () => {
      expect(pushText(NotificationType.INCOMING_CALL, locale, { name: 'Lan' })).toEqual({
        title: 'Lan',
        body: s.call,
      });
      expect(pushText(NotificationType.MISSED_CALL, locale, { name: 'Lan' })).toEqual({
        title: 'Lan',
        body: s.missed,
      });
    });

    it('NTF-27: verification approved and rejected', () => {
      expect(pushText(NotificationType.VERIFICATION_DECIDED, locale, { approved: true }).title).toBe(
        s.approved,
      );
      expect(pushText(NotificationType.VERIFICATION_DECIDED, locale, { approved: false }).title).toBe(
        s.rejected,
      );
      expect(pushText(NotificationType.VERIFICATION_DECIDED, locale, {}).title).toBe(s.rejected);
    });

    it('a missing or blank name falls back to "someone"', () => {
      expect(pushText(NotificationType.NEW_MESSAGE, locale, { name: null, text: 'x' }).title).toBe(s.someone);
      expect(pushText(NotificationType.INCOMING_CALL, locale, { name: '  ' }).title).toBe(s.someone);
    });
  });
});
