import { BadgeCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { COLORS } from '@/shared/theme/colors';
// Direct file import: the profile-card barrel imports this badge.

/** PRO-132: the blue check next to a first name; renders nothing unless `verified`. */
export function VerifiedBadge({ verified, size = 22 }: { verified?: boolean | null; size?: number }) {
  const { t } = useTranslation();
  if (!verified) return null;
  return (
    <BadgeCheck
      size={size}
      color={COLORS.white}
      fill={COLORS.superlike}
      aria-label={t('verification.badge')}
    />
  );
}
