import { MapPin, Plane } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { Place } from './use-passport';

const PURPLE = '#7444C0';

/** DIS-116: where the deck is swiping from; "My location" at home, the city with a plane while passporting. */
export function PassportChip({ place, onPress }: { place: Place | null | undefined; onPress: () => void }) {
  const { t } = useTranslation();
  const Icon = place ? Plane : MapPin;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      aria-label={t('discover.passport.chipLabel')}
      className={cn('max-w-[160px] flex-row items-center gap-1.5 rounded-full px-3 py-1.5', place ? 'bg-brand' : 'bg-brand/10')}
    >
      <Icon size={14} color={place ? '#FFFFFF' : PURPLE} />
      <Text className={cn('text-sm font-semibold', place ? 'text-white' : 'text-brand')} numberOfLines={1}>
        {place ? place.name : t('discover.passport.myLocation')}
      </Text>
    </Pressable>
  );
}
