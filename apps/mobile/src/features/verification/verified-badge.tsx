import { BadgeCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
// Direct file import: the profile-card barrel imports this badge.
import { SUPER_LIKE } from '@/features/profile-card/palette';

/** PRO-132: the blue check next to a first name; renders nothing unless `verified`. */
export function VerifiedBadge({ verified, size = 22 }: { verified?: boolean | null; size?: number }) {
  const { t } = useTranslation();
  if (!verified) return null;
  return <BadgeCheck size={size} color="#FFFFFF" fill={SUPER_LIKE} aria-label={t('verification.badge')} />;
}
