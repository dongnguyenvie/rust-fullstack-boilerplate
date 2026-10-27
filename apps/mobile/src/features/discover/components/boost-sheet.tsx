import { useRouter } from 'expo-router';
import { Zap } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { Text } from '@/shared/ui/text';
import { useUpsellViewed } from '@/features/subscriptions';
import { BottomSheet } from '@/shared/components/bottom-sheet';
import { formatCountdown } from '../hooks/use-countdown';
import type { BoostStatus } from '../types';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { formatDate } from '@/shared/utils/format-date';

/** Which Boost sheet is up (DIS-106). */
export type BoostSheetMode = 'confirm' | 'running' | 'summary' | 'none';

/**
 * DIS-106: confirm a new Boost, the time left on a running one, the summary once it
 * ended, or "none left" with the next reset and the paywall.
 */
export function BoostSheet({
  mode,
  boost,
  msLeft,
  activating,
  onActivate,
  onDismissSummary,
  onClose,
}: {
  mode: BoostSheetMode | null;
  boost: BoostStatus | null;
  msLeft: number;
  activating: boolean;
  onActivate: () => void;
  onDismissSummary: () => void;
  onClose: () => void;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  useUpsellViewed(mode === 'none', 'boost');
  const shown = mode ?? 'confirm';
  const close = shown === 'summary' ? onDismissSummary : onClose;

  return (
    <BottomSheet open={mode !== null} onClose={close}>
      <View className="items-center gap-3">
        <View className="size-16 items-center justify-center rounded-full bg-accent">
          <Zap size={32} color={colors.primary} fill={colors.primary} />
        </View>
        {shown === 'confirm' ? (
          <>
            <Text className="text-center text-2xl font-extrabold">{t('discover.boost.title')}</Text>
            <Text className="text-center text-muted-foreground">{t('discover.boost.body')}</Text>
            <Text className="text-sm font-semibold text-primary">
              {t('discover.boost.remaining', { count: boost?.remaining ?? 0 })}
            </Text>
            <View className="w-full gap-2 pt-2">
              <Button onPress={onActivate} disabled={activating}>
                <Text>{t('discover.boost.start')}</Text>
              </Button>
              <Button variant="ghost" onPress={onClose}>
                <Text>{t('common.notNow')}</Text>
              </Button>
            </View>
          </>
        ) : null}
        {shown === 'running' ? (
          <>
            <Text className="text-center text-2xl font-extrabold">{t('discover.boost.running.title')}</Text>
            <Text className="text-center text-muted-foreground">{t('discover.boost.running.body')}</Text>
            <View className="items-center gap-1 py-2">
              <Text className="text-sm uppercase text-muted-foreground">
                {t('discover.boost.running.timeLeft')}
              </Text>
              <Text
                className="text-4xl font-extrabold text-primary"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatCountdown(msLeft)}
              </Text>
            </View>
            <Button className="w-full" variant="ghost" onPress={onClose}>
              <Text>{t('common.close')}</Text>
            </Button>
          </>
        ) : null}
        {shown === 'summary' ? (
          <>
            <Text className="text-center text-2xl font-extrabold">{t('discover.boost.summary.title')}</Text>
            <Text className="text-center text-lg font-semibold text-primary">
              {t('discover.boost.summary.views', { count: boost?.summary?.views ?? 0 })}
            </Text>
            <Text className="text-center text-muted-foreground">
              {t('discover.boost.summary.likes', { count: boost?.summary?.likes ?? 0 })}
            </Text>
            <Button className="w-full" onPress={onDismissSummary}>
              <Text>{t('discover.boost.summary.ok')}</Text>
            </Button>
          </>
        ) : null}
        {shown === 'none' ? (
          <>
            <Text className="text-center text-2xl font-extrabold">{t('discover.boost.none.title')}</Text>
            <Text className="text-center text-muted-foreground">{t('discover.boost.none.body')}</Text>
            {boost?.resetsAt ? (
              <Text className="text-center text-sm text-muted-foreground">
                {t('discover.boost.none.resets', { date: formatDate(boost.resetsAt) })}
              </Text>
            ) : null}
            <View className="w-full gap-2 pt-2">
              <Button
                onPress={() => {
                  onClose();
                  router.push(routes.paywall('boost', 'PLUS'));
                }}
              >
                <Text>{t('discover.limits.upgrade')}</Text>
              </Button>
              <Button
                variant="outline"
                onPress={() => {
                  onClose();
                  router.push(routes.store('BOOSTS'));
                }}
              >
                <Text>{t('subscriptions.store.getMore')}</Text>
              </Button>
              <Button variant="ghost" onPress={onClose}>
                <Text>{t('common.notNow')}</Text>
              </Button>
            </View>
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}
