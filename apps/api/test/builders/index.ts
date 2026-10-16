import { randomUUID } from 'crypto';
import type {
  AdminAccount,
  Conversation,
  Entitlement,
  Match,
  Message,
  Photo,
  User,
} from '@core/prisma';
import { TEST_NOW } from '../mocks/clock';

type Overrides<T> = Partial<T>;

export const uuid = () => randomUUID();

/** Member row (`User`), onboarded and active. */
export function buildUser(o: Overrides<User> = {}): User {
  const id = o.id ?? uuid();
  return {
    id,
    email: `${id.slice(0, 8)}@example.test`,
    phone: null,
    name: null,
    isActive: true,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    deletedAt: null,
    status: 'ACTIVE',
    suspendedUntil: null,
    firstName: 'Test',
    birthday: new Date('1995-06-01T00:00:00.000Z'),
    birthdayConfirmedAt: TEST_NOW,
    gender: 'WOMAN',
    interestedIn: ['MAN'],
    lat: 10.7769,
    lng: 106.7009,
    locationUpdatedAt: TEST_NOW,
    lastActiveAt: TEST_NOW,
    timeZone: 'Asia/Ho_Chi_Minh',
    locale: 'en',
    onboardingCompletedAt: TEST_NOW,
    purgeAfter: null,
    purgedAt: null,
    deletionReason: null,
    statusBeforeDeletion: null,
    isDemo: false,
    ...o,
  } as User;
}

export function buildAdminAccount(o: Overrides<AdminAccount> = {}): AdminAccount {
  return {
    id: uuid(),
    email: 'admin@example.test',
    passwordHash: 'hash',
    mustChangePassword: false,
    role: 'SUPER_ADMIN',
    status: 'ACTIVE',
    totpSecretEnc: null,
    totpPendingEnc: null,
    totpEnabledAt: null,
    failedAttempts: 0,
    failedWindowStart: null,
    lockedUntil: null,
    lastSignInAt: null,
    createdById: null,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as AdminAccount;
}

/** Match between two members; low / high ids are ordered like the DB CHECK expects. */
export function buildMatch(o: Overrides<Match> = {}): Match {
  const [userLowId, userHighId] = [uuid(), uuid()].sort();
  return {
    id: uuid(),
    userLowId,
    userHighId,
    createdAt: TEST_NOW,
    isSuperLike: false,
    unmatchedAt: null,
    unmatchedById: null,
    endedReason: null,
    seenByLowAt: null,
    seenByHighAt: null,
    expiresAt: null,
    extendedAt: null,
    updatedAt: TEST_NOW,
    extendedById: null,
    ...o,
  } as Match;
}

export function buildConversation(o: Overrides<Conversation> = {}): Conversation {
  return {
    id: uuid(),
    matchId: uuid(),
    lastMessageAt: null,
    lastMessageId: null,
    createdAt: TEST_NOW,
    closedAt: null,
    updatedAt: TEST_NOW,
    ...o,
  } as Conversation;
}

/** Text message by default. */
export function buildMessage(o: Overrides<Message> = {}): Message {
  return {
    id: uuid(),
    conversationId: uuid(),
    senderId: uuid(),
    kind: 'TEXT',
    text: 'hello',
    photoFileId: null,
    photoKey: null,
    photoBucket: null,
    photoStatus: null,
    gifProvider: null,
    gifId: null,
    gifUrl: null,
    gifStillUrl: null,
    gifWidth: null,
    gifHeight: null,
    voiceFileId: null,
    voiceKey: null,
    voiceBucket: null,
    voiceDurationMs: null,
    voiceWaveform: [],
    callId: null,
    callStatus: null,
    callDurationS: null,
    clientMessageId: uuid(),
    createdAt: TEST_NOW,
    deletedAt: null,
    unsentAt: null,
    scrubbedAt: null,
    ...o,
  } as Message;
}

export function buildPhoto(o: Overrides<Photo> = {}): Photo {
  return {
    id: uuid(),
    userId: uuid(),
    fileId: uuid(),
    storageKey: 'photos/test.jpg',
    bucket: 'test',
    position: 0,
    width: 1080,
    height: 1350,
    contentType: 'image/jpeg',
    sizeBytes: 100_000,
    moderationStatus: 'APPROVED',
    rejectionReason: null,
    moderatedAt: TEST_NOW,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    deletedAt: null,
    ...o,
  } as Photo;
}

/** A member's subscription is an `Entitlement` row (SUB-*): active GOLD for 30 days by default. */
export function buildSubscription(o: Overrides<Entitlement> = {}): Entitlement {
  return {
    id: uuid(),
    userId: uuid(),
    plan: 'GOLD',
    transactionId: null,
    source: 'STORE',
    startsAt: TEST_NOW,
    expiresAt: new Date(TEST_NOW.getTime() + 30 * 24 * 3600 * 1000),
    status: 'ACTIVE',
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as Entitlement;
}
