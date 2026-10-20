import type {
  BanAppeal,
  BanEntry,
  ModerationAction,
  ModerationClaim,
  Report,
  SupportRequest,
  UserFlag,
  VerificationRequest,
} from '@core/prisma';
import { TEST_NOW } from '../mocks/clock';
import { randomUUID as uuid } from 'crypto';

type Overrides<T> = Partial<T>;

/** A `WARN` by default. */
export function buildModerationAction(o: Overrides<ModerationAction> = {}): ModerationAction {
  return {
    id: uuid(),
    userId: uuid(),
    type: 'WARN',
    field: null,
    reason: 'harassment',
    note: 'Repeated rude messages',
    expiresAt: null,
    actorId: uuid(),
    reportId: null,
    acknowledgedAt: null,
    createdAt: TEST_NOW,
    ...o,
  } as ModerationAction;
}

export function buildBanEntry(o: Overrides<BanEntry> = {}): BanEntry {
  return {
    id: uuid(),
    kind: 'EMAIL',
    valueHash: 'a'.repeat(64),
    reason: 'harassment',
    note: null,
    userId: null,
    actionId: null,
    actorId: null,
    createdAt: TEST_NOW,
    ...o,
  } as BanEntry;
}

/** A `PENDING` appeal against a `BAN`. */
export function buildBanAppeal(o: Overrides<BanAppeal> = {}): BanAppeal {
  return {
    id: uuid(),
    userId: uuid(),
    actionId: uuid(),
    sanctionType: 'BAN',
    message: 'I think this ban was a mistake, please review it.',
    locale: 'en',
    status: 'PENDING',
    note: null,
    decidedById: null,
    decidedAt: null,
    ip: null,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as BanAppeal;
}

export function buildModerationClaim(o: Overrides<ModerationClaim> = {}): ModerationClaim {
  return {
    id: uuid(),
    itemType: 'PHOTO',
    itemId: uuid(),
    moderatorId: uuid(),
    expiresAt: new Date(TEST_NOW.getTime() + 30 * 60 * 1000),
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as ModerationClaim;
}

/** An open report from a profile. */
export function buildReport(o: Overrides<Report> = {}): Report {
  return {
    id: uuid(),
    reporterId: uuid(),
    reportedId: uuid(),
    reasons: ['harassment'],
    details: null,
    context: 'PROFILE',
    conversationId: null,
    status: 'OPEN',
    priority: 'NORMAL',
    isLowTrust: false,
    resolution: null,
    resolvedById: null,
    resolvedAt: null,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as Report;
}

export function buildUserFlag(o: Overrides<UserFlag> = {}): UserFlag {
  return {
    id: uuid(),
    userId: uuid(),
    type: 'LIKE_EVERYONE',
    priority: 'NORMAL',
    details: null,
    resolution: null,
    createdAt: TEST_NOW,
    resolvedAt: null,
    updatedAt: TEST_NOW,
    ...o,
  } as UserFlag;
}

/** A submitted (`PENDING`) selfie request. */
export function buildVerificationRequest(o: Overrides<VerificationRequest> = {}): VerificationRequest {
  return {
    id: uuid(),
    userId: uuid(),
    pose: 'PEACE_SIGN',
    status: 'PENDING',
    method: null,
    fileId: uuid(),
    storageKey: 'files/u/verification_selfie/selfie.jpg',
    bucket: 'test',
    photoIds: [uuid()],
    provider: null,
    similarity: null,
    faceCount: null,
    reason: null,
    reviewedById: null,
    submittedAt: TEST_NOW,
    decidedAt: null,
    selfieDeletedAt: null,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as VerificationRequest;
}

/** An open request from a signed-in member. */
export function buildSupportRequest(o: Overrides<SupportRequest> = {}): SupportRequest {
  return {
    id: uuid(),
    userId: uuid(),
    email: null,
    category: 'ACCOUNT',
    message: 'I cannot change my birthday.',
    appVersion: '1.0.0',
    platform: 'IOS',
    locale: 'en',
    attachmentFileId: null,
    status: 'OPEN',
    adminNote: null,
    closedById: null,
    closedAt: null,
    createdAt: TEST_NOW,
    ...o,
  } as SupportRequest;
}
