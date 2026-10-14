import { ageOn } from '@repo/core';
import { useState } from 'react';
import { useClient, useQuery, type CombinedError } from 'urql';
import { fail, ok, readApiError, type ApiError, type Result } from '@/lib/graphql';
import {
  MyCardPreviewDocument,
  MyDiscoverySettingsDocument,
  MyProfileDocument,
  PauseProfileDocument,
  ResumeProfileDocument,
  UpdateDiscoverySettingsDocument,
  UpdateProfileDocument,
} from '@/graphql';
import type { UpdateDiscoverySettingsInput, UpdateProfileInput } from '@/graphql';
import { useMe } from '@/features/onboarding';
import type { CardProfile } from '@/features/profile-card';
import type { DiscoverySettings } from './types';

/** API error with the `field` the profile rules report (PRO-38a, PRO-74). */
export type ProfileError = ApiError & { field?: string; rule?: string };

type ProfileResult = Result<void, ProfileError>;

/** Age from a `YYYY-MM-DD` birthday, on today's date (P1.1). */
export function ageFromBirthday(birthday: string | null | undefined): number | null {
  return birthday ? ageOn(birthday) : null;
}

/** `me` basics and the profile fields (PRO-30..36), plus pause state. */
export function useMyProfile() {
  const me = useMe();
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyProfileDocument, requestPolicy: 'cache-and-network' });
  const failed = error ?? me.error;
  return {
    me: me.me,
    profile: data?.myProfile.profile ?? null,
    loading: (fetching && !data) || (me.fetching && !me.me),
    error: data && me.me ? null : failed ? readApiError<ProfileError>(failed) : null,
    reload: () => {
      me.refetch({ requestPolicy: 'network-only' });
      refetch({ requestPolicy: 'network-only' });
    },
  };
}

/** PRO-40: my card as the deck renders it (approved photos, gender only when shown, 1 km). */
export function useCardPreview() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyCardPreviewDocument, requestPolicy: 'network-only' });
  const card: CardProfile | null = data?.myCardPreview.card ?? null;
  return {
    card,
    loading: fetching && !data,
    error: data ? null : error ? readApiError<ProfileError>(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}

/** Partial save (PRO-38a): send only changed fields; null or '' clears one. */
export function useUpdateProfile() {
  const client = useClient();
  const [saving, setSaving] = useState(false);
  async function save(input: UpdateProfileInput): Promise<ProfileResult> {
    setSaving(true);
    try {
      const { data, error } = await client.mutation(UpdateProfileDocument, { input }).toPromise();
      return data ? ok() : fail(readApiError<ProfileError>(error));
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
  async function setPaused(paused: boolean): Promise<ProfileResult> {
    setPending(true);
    try {
      const { data, error } = paused
        ? await client.mutation(PauseProfileDocument, {}).toPromise()
        : await client.mutation(ResumeProfileDocument, {}).toPromise();
      return data ? ok() : fail(readApiError<ProfileError>(error));
    } finally {
      setPending(false);
    }
  }
  return { setPaused, pending };
}


/** PRO-50..56: read and save the discovery settings; each committed change is saved at once. */
export function useDiscoverySettings() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyDiscoverySettingsDocument, requestPolicy: 'cache-and-network' });
  const [saving, setSaving] = useState(false);
  async function save(input: UpdateDiscoverySettingsInput): Promise<ProfileResult> {
    setSaving(true);
    try {
      const result = await client.mutation(UpdateDiscoverySettingsDocument, { input }).toPromise();
      return result.data ? ok() : fail(readApiError<ProfileError>(result.error));
    } finally {
      setSaving(false);
    }
  }
  return {
    settings: data?.myDiscoverySettings.settings ?? null,
    loading: fetching && !data,
    error: data ? null : error ? readApiError<ProfileError>(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
    save,
    saving,
  };
}
