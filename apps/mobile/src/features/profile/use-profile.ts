import { useState } from 'react';
import { useClient, useQuery, type CombinedError } from 'urql';
import { readAuthError, type AuthError } from '@/features/auth';
import type { DiscoverySettingsFieldsFragment, UpdateDiscoverySettingsInput, UpdateProfileInput } from '@/graphql/graphql';
import { ageOn } from '@/features/onboarding';
import type { CardProfile } from '@/features/profile-card';
import {
  MyCardPreviewQuery,
  MyDiscoverySettingsQuery,
  MyProfileQuery,
  PauseProfileMutation,
  ResumeProfileMutation,
  UpdateDiscoverySettingsMutation,
  UpdateProfileMutation,
} from './profile.graphql';

/** API error with the `field` the profile rules report (PRO-38a, PRO-74). */
export type ProfileError = AuthError & { field?: string; rule?: string };

export type Result = { ok: true } | { ok: false; error: ProfileError };

const toError = (error: CombinedError | undefined): ProfileError => (error ? readAuthError(error) : { code: 'UNKNOWN' });

/** Age from a `YYYY-MM-DD` birthday, on today's date (P1.1). */
export function ageFromBirthday(birthday: string | null | undefined): number | null {
  if (!birthday) return null;
  const [y, m, d] = birthday.split('-').map(Number);
  if (!y || !m || !d) return null;
  return ageOn(new Date(y, m - 1, d));
}

/** `me` basics and the profile fields (PRO-30..36), plus pause state. */
export function useMyProfile() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyProfileQuery, requestPolicy: 'cache-and-network' });
  return {
    me: data?.me ?? null,
    profile: data?.myProfile ?? null,
    loading: fetching && !data,
    error: data ? null : error ? toError(error) : null,
    retry: () => refetch({ requestPolicy: 'network-only' }),
  };
}

/** PRO-40: my card as the deck renders it (approved photos, gender only when shown, 1 km). */
export function useCardPreview() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyCardPreviewQuery, requestPolicy: 'network-only' });
  const card: CardProfile | null = data?.myCardPreview ?? null;
  return {
    card,
    loading: fetching && !data,
    error: data ? null : error ? toError(error) : null,
    retry: () => refetch({ requestPolicy: 'network-only' }),
  };
}

/** Partial save (PRO-38a): send only changed fields; null or '' clears one. */
export function useUpdateProfile() {
  const client = useClient();
  const [saving, setSaving] = useState(false);
  async function save(input: UpdateProfileInput): Promise<Result> {
    setSaving(true);
    try {
      const { data, error } = await client.mutation(UpdateProfileMutation, { input }).toPromise();
      return data ? { ok: true } : { ok: false, error: toError(error) };
    } finally {
      setSaving(false);
    }
  }
  return { save, saving };
}

/** PRO-60..64: pause hides the member from Discover; matches and chats keep working. */
export function usePauseProfile() {
  const client = useClient();
  const [pending, setPending] = useState(false);
  async function setPaused(paused: boolean): Promise<Result> {
    setPending(true);
    try {
      const { data, error } = paused
        ? await client.mutation(PauseProfileMutation, {}).toPromise()
        : await client.mutation(ResumeProfileMutation, {}).toPromise();
      return data ? { ok: true } : { ok: false, error: toError(error) };
    } finally {
      setPending(false);
    }
  }
  return { setPaused, pending };
}

export type DiscoverySettings = DiscoverySettingsFieldsFragment;

/** PRO-50..56: read and save the discovery settings; each committed change is saved at once. */
export function useDiscoverySettings() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyDiscoverySettingsQuery, requestPolicy: 'cache-and-network' });
  const [saving, setSaving] = useState(false);
  async function save(input: UpdateDiscoverySettingsInput): Promise<Result> {
    setSaving(true);
    try {
      const result = await client.mutation(UpdateDiscoverySettingsMutation, { input }).toPromise();
      return result.data ? { ok: true } : { ok: false, error: toError(result.error) };
    } finally {
      setSaving(false);
    }
  }
  return {
    settings: data?.myDiscoverySettings ?? null,
    loading: fetching && !data,
    error: data ? null : error ? toError(error) : null,
    retry: () => refetch({ requestPolicy: 'network-only' }),
    save,
    saving,
  };
}
