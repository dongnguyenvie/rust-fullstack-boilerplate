import { randomUUID } from 'crypto';
import type {
  AdminAccount,
  CallSession,
  ConnectedAccount,
  Conversation,
  ConversationMember,
  Entitlement,
  File,
  Match,
  Message,
  Photo,
  PhotoReview,
  Profile,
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

export function buildConversationMember(o: Overrides<ConversationMember> = {}): ConversationMember {
  return {
    conversationId: uuid(),
    userId: uuid(),
    lastReadMessageId: null,
    lastReadAt: null,
    videoCallsEnabled: false,
    createdAt: TEST_NOW,
    ...o,
  } as ConversationMember;
}

/** Video call (CHA-108), ringing by default. */
export function buildCallSession(o: Overrides<CallSession> = {}): CallSession {
  const id = o.id ?? uuid();
  return {
    id,
    conversationId: uuid(),
    callerId: uuid(),
    calleeId: uuid(),
    status: 'RINGING',
    endReason: null,
    provider: 'stub',
    room: `call_${id}`,
    createdAt: TEST_NOW,
    answeredAt: null,
    endedAt: null,
    lastAliveAt: null,
    updatedAt: TEST_NOW,
    ...o,
  } as CallSession;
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

/** Profile row with every optional field empty and the default flags (PRO-30..38, DIS-82..90). */
export function buildProfile(o: Overrides<Profile> = {}): Profile {
  return {
    userId: uuid(),
    bio: null,
    jobTitle: null,
    company: null,
    school: null,
    heightCm: null,
    lookingFor: null,
    interests: [],
    smoking: null,
    drinking: null,
    workout: null,
    pets: null,
    diet: null,
    zodiac: null,
    religion: null,
    showGender: true,
    showRecentlyActive: true,
    hideAge: false,
    hideDistance: false,
    incognito: false,
    pausedAt: null,
    verifiedAt: null,
    verifiedPhotoIds: [],
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as Profile;
}

/** A `PENDING` profile photo upload owned by `ownerUserId`. */
export function buildFile(o: Overrides<File> = {}): File {
  const ownerUserId = o.ownerUserId ?? uuid();
  return {
    id: uuid(),
    ownerUserId,
    storageKey: `files/${ownerUserId}/profile_photo/${uuid()}.jpg`,
    bucket: 'test',
    originalName: 'photo.jpg',
    contentType: 'image/jpeg',
    size: 100_000,
    folder: null,
    featureType: 'PROFILE_PHOTO',
    isPublic: false,
    status: 'PENDING',
    etag: null,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as File;
}

/** A profile photo screening still in `SCREENING` (MOD-3). */
export function buildPhotoReview(o: Overrides<PhotoReview> = {}): PhotoReview {
  return {
    id: uuid(),
    kind: 'PROFILE',
    photoId: uuid(),
    videoId: null,
    messageId: null,
    userId: uuid(),
    storageKey: 'files/u/profile_photo/a.jpg',
    bucket: 'test',
    status: 'SCREENING',
    priority: 'NORMAL',
    provider: 'rekognition',
    labels: null,
    topConfidence: null,
    reason: null,
    reviewedById: null,
    reviewedAt: null,
    phash: null,
    faceCount: null,
    heldKey: null,
    heldBucket: null,
    purgedAt: null,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as PhotoReview;
}

/** Spotify connection (PRO-160); tokens are placeholders, encrypt them in the spec when the code decrypts. */
export function buildConnectedAccount(o: Overrides<ConnectedAccount> = {}): ConnectedAccount {
  return {
    id: uuid(),
    userId: uuid(),
    provider: 'SPOTIFY',
    externalId: 'spotify-user',
    displayName: 'Listener',
    accessToken: 'enc-access',
    refreshToken: 'enc-refresh',
    tokenExpiresAt: new Date(TEST_NOW.getTime() + 3600_000),
    scopes: ['user-top-read'],
    topArtists: [],
    anthem: null,
    refreshedAt: TEST_NOW,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as ConnectedAccount;
}
export * from './moderation';
