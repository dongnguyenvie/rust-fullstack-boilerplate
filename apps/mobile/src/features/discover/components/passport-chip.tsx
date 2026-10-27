import { Plane } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';

import { cn } from '@/shared/utils/cn';
import type { Place } from '../types';
import { COLORS } from '@/shared/theme/colors';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

/**
 * DIS-116: where the deck is swiping from, as a round header button (mockup `.icon-btn`):
 * outlined at home, filled plum while passporting; the label names the city.
 */
export function PassportChip({ place, onPress }: { place: Place | null | undefined; onPress: () => void }) {
  const { t } = useTranslation();
  const palette = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      aria-label={
        place ? `${t('discover.passport.chipLabel')}: ${place.name}` : t('discover.passport.chipLabel')
      }
      className={cn(
        'size-[38px] items-center justify-center rounded-full border',
        place ? 'border-primary bg-primary' : 'border-border bg-card',
      )}
    >
      <Plane size={18} color={place ? COLORS.white : palette.ink2} />
    </Pressable>
  );
}
