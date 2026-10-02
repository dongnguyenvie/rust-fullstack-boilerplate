import { NotificationType } from './notifications.constants';

export type PushLocale = 'en' | 'vi';

export interface PushText {
  title: string;
  body: string;
}

interface Strings {
  newMatchTitle: string;
  newMatchBody: (name: string) => string;
  photo: string;
  messagesBody: (count: number) => string;
  superLikeTitle: string;
  superLikeBody: string;
  matchExpiringTitle: string;
  matchExpiringBody: (name: string) => string;
  incomingCall: string;
  missedCall: string;
  verificationApprovedTitle: string;
  verificationApprovedBody: string;
  verificationRejectedTitle: string;
  verificationRejectedBody: string;
  someone: string;
}

const STRINGS: Record<PushLocale, Strings> = {
  en: {
    newMatchTitle: "It's a match!",
    newMatchBody: (name) => `You and ${name} liked each other.`,
    photo: '📷 Photo',
    messagesBody: (count) => `Sent ${count} messages`,
    superLikeTitle: 'Someone super liked you!',
    superLikeBody: 'Open Heart Flint to see.',
    matchExpiringTitle: 'Your match is expiring',
    matchExpiringBody: (name) => `Say hi to ${name} before your match ends.`,
    incomingCall: 'Incoming video call',
    missedCall: 'Missed video call',
    verificationApprovedTitle: "You're verified!",
    verificationApprovedBody: 'Your profile now shows the verified badge.',
    verificationRejectedTitle: "We couldn't verify you",
    verificationRejectedBody: 'Open Heart Flint to see why and try again.',
    someone: 'Someone',
  },
  vi: {
    newMatchTitle: 'Bạn có một match mới!',
    newMatchBody: (name) => `Bạn và ${name} đã thích nhau.`,
    photo: '📷 Ảnh',
    messagesBody: (count) => `Đã gửi ${count} tin nhắn`,
    superLikeTitle: 'Có người vừa Super Like bạn!',
    superLikeBody: 'Mở Heart Flint để xem.',
    matchExpiringTitle: 'Match của bạn sắp hết hạn',
    matchExpiringBody: (name) => `Hãy chào ${name} trước khi match kết thúc.`,
    incomingCall: 'Cuộc gọi video đến',
    missedCall: 'Cuộc gọi video nhỡ',
    verificationApprovedTitle: 'Bạn đã được xác minh!',
    verificationApprovedBody: 'Hồ sơ của bạn giờ có huy hiệu đã xác minh.',
    verificationRejectedTitle: 'Chưa thể xác minh bạn',
    verificationRejectedBody: 'Mở Heart Flint để xem lý do và thử lại.',
    someone: 'Ai đó',
  },
};

export function normalizeLocale(locale: string | null | undefined): PushLocale {
  return locale === 'vi' ? 'vi' : 'en';
}

/** NTF-3: `count` above 1 is the collapsed form. The super like text never carries a name (DIS-42). */
export function pushText(
  type: NotificationType,
  locale: PushLocale,
  input: { name?: string | null; text?: string | null; count?: number; approved?: boolean },
): PushText {
  const s = STRINGS[locale];
  const name = input.name?.trim() || s.someone;
  switch (type) {
    case NotificationType.NEW_MATCH:
      return { title: s.newMatchTitle, body: s.newMatchBody(name) };
    case NotificationType.NEW_MESSAGE:
      if ((input.count ?? 1) > 1) return { title: name, body: s.messagesBody(input.count!) };
      return { title: name, body: input.text?.trim() || s.photo };
    case NotificationType.SUPER_LIKE:
      return { title: s.superLikeTitle, body: s.superLikeBody };
    case NotificationType.MATCH_EXPIRING:
      return { title: s.matchExpiringTitle, body: s.matchExpiringBody(name) };
    case NotificationType.INCOMING_CALL:
      return { title: name, body: s.incomingCall };
    case NotificationType.MISSED_CALL:
      return { title: name, body: s.missedCall };
    case NotificationType.VERIFICATION_DECIDED:
      return input.approved
        ? { title: s.verificationApprovedTitle, body: s.verificationApprovedBody }
        : { title: s.verificationRejectedTitle, body: s.verificationRejectedBody };
  }
}
