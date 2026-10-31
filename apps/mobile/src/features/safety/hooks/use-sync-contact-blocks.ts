import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { ExistingContact } from 'expo-contacts/legacy';
import { getLocales } from 'expo-localization';
import { attempt, fail, internalError, ok, usePending, type Result } from '@/core/api';
import {
  contactBlockConfig,
  getContactBlocksQueryKey,
  removeAllContactBlocks,
  syncContactBlocks,
} from '@/core/api/__generated__/safety/safety';
import { hashContacts } from '../contacts-hash';

/** SAF-48..51, SAF-56: hash on the device, upload hashes only, retry once on a rotated pepper. */
export function useSyncContactBlocks() {
  const queryClient = useQueryClient();
  const { pending, track } = usePending();

  const refreshSummary = useCallback(
    () => queryClient.invalidateQueries({ queryKey: getContactBlocksQueryKey() }),
    [queryClient],
  );

  const sync = useCallback(
    (picked: ExistingContact[]): Promise<Result<{ truncated: boolean }>> =>
      track(async () => {
        const region = getLocales()[0]?.regionCode ?? undefined;
        for (let round = 0; round < 2; round++) {
          const config = await attempt(contactBlockConfig);
          if (!config.ok) return config;
          const { pepper, pepperVersion, maxHashes } = config.value;
          const all = await hashContacts(picked, pepper, region ?? undefined);
          const hashes = all.slice(0, maxHashes);
          const synced = await attempt(() => syncContactBlocks({ pepperVersion, hashes }));
          if (synced.ok) {
            await refreshSummary();
            return ok({ truncated: all.length > hashes.length });
          }
          if (synced.error.code !== 'PEPPER_OUTDATED' || round === 1) return fail(synced.error);
        }
        return fail(internalError());
      }),
    [track, refreshSummary],
  );

  const removeAll = useCallback(
    (): Promise<Result> =>
      track(async () => {
        const result = await attempt(removeAllContactBlocks);
        if (!result.ok) return result;
        await refreshSummary();
        return ok();
      }),
    [track, refreshSummary],
  );

  return { sync, removeAll, pending };
}
