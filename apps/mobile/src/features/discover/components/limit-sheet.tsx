import type { PaywallEntry } from '@repo/core';
import { useRouter } from 'expo-router';
import { Heart, RotateCcw, Star } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { Text } from '@/shared/ui/text';
import { useUpsellViewed } from '@/features/subscriptions';
import { BottomSheet } from '@/shared/components/bottom-sheet';
import { formatCountdown, useCountdown } from '../hooks/use-countdown';
import { routes } from '@/core/navigation/routes';
import { COLORS } from '@/shared/theme/colors';

/** Why the sheet opened: out of likes (DIS-31), out of super likes (DIS-41), rewind not included (DIS-51). */
export type LimitKind = 'likes' | 'superLikes' | 'rewind';

const ICON = { likes: Heart, superLikes: Star, rewind: RotateCcw };
const ENTRY: Record<LimitKind, PaywallEntry> = {
  likes: 'like_limit',
  superLikes: 'super_like_limit',
  rewind: 'rewind',
};
const COLOR = { likes: COLORS.like, superLikes: COLORS.superlike, rewind: COLORS.gold };

/**
 * Limit reached: a live countdown to the reset and the upgrade pitch that leads to the paywall.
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
  const router = useRouter();
  useUpsellViewed(kind !== null, ENTRY[kind ?? 'likes']);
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
            <Text className="text-4xl font-extrabold text-primary" style={{ fontVariant: ['tabular-nums'] }}>
              {formatCountdown(left)}
            </Text>
          </View>
        ) : null}
        <View className="w-full gap-2 pt-2">
          <Button
            onPress={() => {
              onClose();
              router.push(routes.paywall(ENTRY[shown], 'PLUS'));
            }}
          >
            <Text>{t('discover.limits.upgrade')}</Text>
          </Button>
          {shown === 'superLikes' ? (
            <Button
              variant="outline"
              onPress={() => {
                onClose();
                router.push(routes.store('SUPER_LIKES'));
              }}
            >
              <Text>{t('subscriptions.store.getMore')}</Text>
            </Button>
          ) : null}
          <Button variant="ghost" onPress={onClose}>
            <Text>{t('common.notNow')}</Text>
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
}
