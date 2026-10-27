import { useQuery } from 'urql';
import { readApiError } from '@/core/graphql';
import { MyCardPreviewDocument } from '@/graphql';
import type { CardProfile } from '@/features/profile-card';
import type { ProfileError } from '../profile-error';

/** PRO-40: my card as the deck renders it (approved photos, gender only when shown, 1 km). */
export function useCardPreview() {
  const [{ data, fetching, error }, refetch] = useQuery({
    query: MyCardPreviewDocument,
    requestPolicy: 'network-only',
  });
  const card: CardProfile | null = data?.myCardPreview.card ?? null;
  return {
    card,
    loading: fetching && !data,
    error: data ? null : error ? readApiError<ProfileError>(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
