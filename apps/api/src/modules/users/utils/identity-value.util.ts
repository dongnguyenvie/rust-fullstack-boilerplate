import { createHmac } from 'crypto';
import { AuthProvider } from '@repo/core';
import { canonicalEmail } from '@modules/auth/utils/email.util';

/** Which form an identity value has (ACC-70, ACC-156); moderation maps it to `BanEntryKind`. */
export type IdentityValueKind = 'email' | 'phone' | 'subject';

export interface IdentityValue {
  kind: IdentityValueKind;
  value: string;
}

export interface IdentityRow {
  provider: string;
  providerUserId: string;
  email: string | null;
}

/** ACC-156: an E.164 number keeps only `+` and digits. */
export const canonicalPhone = (raw: string) => raw.replace(/[^\d+]/g, '');

/** ACC-70: `google:<sub>` / `apple:<sub>` / `facebook:<id>`; the provider prefix is lower-case, the subject kept as given. */
export const providerSubject = (provider: string, subject: string) => `${provider.toLowerCase()}:${subject}`;

/**
 * ACC-70 / ACC-74 / ACC-156: the one canonical string of each identity value, shared by the
 * ban list (moderation) and the under-18 block (users) so a value blocked by one hashes the
 * same in the other: the canonical email (ACC-73), the bare E.164 phone, and `<provider>:<sub>`.
 * Tombstone addresses (`*.invalid`, deleted and phone-only accounts) are not identity values.
 */
export function identityValues(
  emails: (string | null | undefined)[],
  identities: IdentityRow[],
): IdentityValue[] {
  const values = new Map<string, IdentityValueKind>();
  const addEmail = (raw: string | null | undefined) => {
    if (raw && raw.includes('@') && !raw.endsWith('.invalid')) values.set(canonicalEmail(raw), 'email');
  };
  emails.forEach(addEmail);
  for (const identity of identities) {
    addEmail(identity.email);
    if (identity.provider === AuthProvider.PHONE)
      values.set(canonicalPhone(identity.providerUserId), 'phone');
    else if (identity.provider !== AuthProvider.EMAIL)
      values.set(providerSubject(identity.provider, identity.providerUserId), 'subject');
  }
  return [...values].map(([value, kind]) => ({ kind, value }));
}

/** `HMAC-SHA256(secret, value)` with `secrets.banList` (NOL-107), the hash both lists store. */
export const hashIdentityValue = (secret: string, value: string) =>
  createHmac('sha256', secret).update(value).digest('hex');
