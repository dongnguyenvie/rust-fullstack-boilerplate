import { readApiError } from '@/core/api';
import { useMyCardPreview } from '@/core/api/__generated__/discovery/discovery';
import type { CardProfile } from '@/features/profile-card';
import type { ProfileError } from '../profile-error';

/** PRO-40: my card as the deck renders it (approved photos, gender only when shown, 1 km). */
export function useCardPreview() {
  const q = useMyCardPreview();
  const card: CardProfile | null = q.data?.card ?? null;
  return {
    card,
    loading: q.isPending,
    error: card ? null : q.error ? readApiError<ProfileError>(q.error) : null,
    reload: () => q.refetch(),
  };
}
