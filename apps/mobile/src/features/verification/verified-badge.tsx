import { BadgeCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

/** PRO-132: the blue check next to a first name; renders nothing unless `verified`. */
export function VerifiedBadge({ verified, size = 22 }: { verified?: boolean | null; size?: number }) {
  const { t } = useTranslation();
  if (!verified) return null;
  return <BadgeCheck size={size} color="#FFFFFF" fill="#1D9BF0" aria-label={t('verification.badge')} />;
}
