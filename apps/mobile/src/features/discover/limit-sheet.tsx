import { Heart, RotateCcw, Star } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { BottomSheet } from './bottom-sheet';
import { formatCountdown, useCountdown } from './use-countdown';

/** Why the sheet opened: out of likes (DIS-31), out of super likes (DIS-41), rewind not included (DIS-51). */
export type LimitKind = 'likes' | 'superLikes' | 'rewind';

const ICON = { likes: Heart, superLikes: Star, rewind: RotateCcw };
const COLOR = { likes: '#21D07C', superLikes: '#3CA3E8', rewind: '#F5B748' };

/**
 * Limit reached: a live countdown to the reset and the upgrade pitch. The paywall is not
 * wired yet (M5), so the upgrade button only closes the sheet.
 */
export function LimitSheet({
  kind,
  resetsAt,
  onClose,
  onReset,
}: {
  kind: LimitKind | null;
  resetsAt?: string | null;
  onClose: () => void;
  /** The countdown reached zero. */
  onReset: () => void;
}) {
  const { t } = useTranslation();
  const left = useCountdown(kind && kind !== 'rewind' ? resetsAt : null, onReset);
  const shown = kind ?? 'likes';
  const Icon = ICON[shown];

  return (
    <BottomSheet open={kind !== null} onClose={onClose}>
      <View className="items-center gap-3">
        <View className="size-16 items-center justify-center rounded-full bg-muted">
          <Icon size={32} color={COLOR[shown]} fill={COLOR[shown]} />
        </View>
        <Text className="text-center text-2xl font-extrabold">{t(`discover.limits.${shown}.title`)}</Text>
        <Text className="text-center text-muted-foreground">{t(`discover.limits.${shown}.body`)}</Text>
        {shown !== 'rewind' && left > 0 ? (
          <View className="items-center gap-1 py-2">
            <Text className="text-sm uppercase text-muted-foreground">{t('discover.limits.resetsIn')}</Text>
            <Text className="text-4xl font-extrabold text-brand" style={{ fontVariant: ['tabular-nums'] }}>
              {formatCountdown(left)}
            </Text>
          </View>
        ) : null}
        <View className="w-full gap-2 pt-2">
          <Button onPress={onClose}>
            <Text>{t('discover.limits.upgrade')}</Text>
          </Button>
          <Text className="text-center text-xs text-muted-foreground">{t('discover.limits.upgradeSoon')}</Text>
          <Button variant="ghost" onPress={onClose}>
            <Text>{t('discover.limits.notNow')}</Text>
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
}
