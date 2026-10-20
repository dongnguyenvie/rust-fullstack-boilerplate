import * as Crypto from 'expo-crypto';
import type { ExistingContact } from 'expo-contacts/legacy';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { ContactKind } from '@repo/core';

export interface ContactHash {
  kind: ContactKind;
  hash: string;
}

/** SAF-48: every phone (E.164, invalid ones skipped) and email (trimmed, lower-case) of the picked contacts. */
function contactValues(contacts: ExistingContact[], region?: string): { kind: ContactKind; value: string }[] {
  const values = new Map<string, { kind: ContactKind; value: string }>();
  for (const contact of contacts) {
    for (const entry of contact.phoneNumbers ?? []) {
      const parsed = entry.number
        ? parsePhoneNumberFromString(entry.number.trim(), region as CountryCode | undefined)
        : undefined;
      if (parsed?.isValid())
        values.set(`PHONE:${parsed.number}`, { kind: ContactKind.PHONE, value: parsed.number });
    }
    for (const entry of contact.emails ?? []) {
      const email = entry.email?.trim().toLowerCase();
      if (email && email.includes('@'))
        values.set(`EMAIL:${email}`, { kind: ContactKind.EMAIL, value: email });
    }
  }
  return [...values.values()];
}

/** SAF-49: SHA-256 hex of "<pepper>:<kind>:<value>", the same function the API runs. Raw values never leave this module. */
export async function hashContacts(
  contacts: ExistingContact[],
  pepper: string,
  region?: string,
): Promise<ContactHash[]> {
  const values = contactValues(contacts, region);
  return Promise.all(
    values.map(async ({ kind, value }) => ({
      kind,
      hash: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${pepper}:${kind}:${value}`),
    })),
  );
}
