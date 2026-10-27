import { useCallback } from 'react';
import { useClient } from 'urql';
import type { ExistingContact } from 'expo-contacts/legacy';
import { getLocales } from 'expo-localization';
import { fail, internalError, ok, readApiError, usePending, type Result } from '@/core/graphql';
import {
  ContactBlockConfigDocument,
  ContactBlocksDocument,
  RemoveAllContactBlocksDocument,
  SyncContactBlocksDocument,
} from '@/graphql';
import { hashContacts } from '../contacts-hash';

/** SAF-48..51, SAF-56: hash on the device, upload hashes only, retry once on a rotated pepper. */
export function useSyncContactBlocks() {
  const client = useClient();
  const { pending, track } = usePending();

  const sync = useCallback(
    (picked: ExistingContact[]): Promise<Result<{ truncated: boolean }>> =>
      track(async () => {
        const region = getLocales()[0]?.regionCode ?? undefined;
        for (let attempt = 0; attempt < 2; attempt++) {
          const config = await client
            .query(ContactBlockConfigDocument, {}, { requestPolicy: 'network-only' })
            .toPromise();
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
      }),
    [client, track],
  );

  const removeAll = useCallback(
    (): Promise<Result> =>
      track(async () => {
        const { data, error } = await client.mutation(RemoveAllContactBlocksDocument, {}).toPromise();
        if (!data?.removeAllContactBlocks.ok) return fail(readApiError(error));
        await client.query(ContactBlocksDocument, {}, { requestPolicy: 'network-only' }).toPromise();
        return ok();
      }),
    [client, track],
  );

  return { sync, removeAll, pending };
}
