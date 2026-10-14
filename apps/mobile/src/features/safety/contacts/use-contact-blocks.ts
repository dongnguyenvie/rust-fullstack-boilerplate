import { useCallback, useState } from 'react';
import { useClient } from 'urql';
import * as Contacts from 'expo-contacts/legacy';
import { getLocales } from 'expo-localization';
import { fail, internalError, ok, readApiError, type Result } from '@/lib/graphql';
import { ContactBlockConfigDocument, ContactBlocksDocument, RemoveAllContactBlocksDocument, SyncContactBlocksDocument } from '@/graphql';
import { hashContacts } from './hash';

/** SAF-47: ask for the OS contacts permission; `blocked` means the member must open Settings. */
export async function requestContactsAccess(): Promise<'granted' | 'denied' | 'blocked'> {
  const current = await Contacts.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'blocked';
  const asked = await Contacts.requestPermissionsAsync();
  return asked.granted ? 'granted' : asked.canAskAgain ? 'denied' : 'blocked';
}

/** Name plus the fields hashing needs; the list is only ever shown on this device. */
export async function loadContacts(): Promise<Contacts.ExistingContact[]> {
  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers, Contacts.Fields.Emails],
    sort: Contacts.SortTypes.FirstName,
  });
  return data;
}

/** SAF-48..51, SAF-56: hash on the device, upload hashes only, retry once on a rotated pepper. */
export function useSyncContactBlocks() {
  const client = useClient();
  const [fetching, setFetching] = useState(false);

  const sync = useCallback(
    async (picked: Contacts.ExistingContact[]): Promise<Result<{ truncated: boolean }>> => {
      setFetching(true);
      try {
        const region = getLocales()[0]?.regionCode ?? undefined;
        for (let attempt = 0; attempt < 2; attempt++) {
          const config = await client.query(ContactBlockConfigDocument, {}, { requestPolicy: 'network-only' }).toPromise();
          if (!config.data) return fail(readApiError(config.error));
          const { pepper, pepperVersion, maxHashes } = config.data.contactBlockConfig;
          const all = await hashContacts(picked, pepper, region ?? undefined);
          const hashes = all.slice(0, maxHashes);
          const { data, error } = await client
            .mutation(SyncContactBlocksDocument, { input: { pepperVersion, hashes } })
            .toPromise();
          if (data) {
            await client.query(ContactBlocksDocument, {}, { requestPolicy: 'network-only' }).toPromise();
            return ok({ truncated: all.length > hashes.length });
          }
          const err = readApiError(error);
          if (err.code !== 'PEPPER_OUTDATED' || attempt === 1) return fail(err);
        }
        return fail(internalError());
      } finally {
        setFetching(false);
      }
    },
    [client],
  );

  const removeAll = useCallback(async (): Promise<Result> => {
    setFetching(true);
    const { data, error } = await client.mutation(RemoveAllContactBlocksDocument, {}).toPromise();
    setFetching(false);
    if (!data?.removeAllContactBlocks.ok) return fail(readApiError(error));
    await client.query(ContactBlocksDocument, {}, { requestPolicy: 'network-only' }).toPromise();
    return ok();
  }, [client]);

  return { sync, removeAll, fetching };
}
