import { useRouter } from 'expo-router';
import {
  BadgeCheck,
  Coffee,
  Dumbbell,
  Gamepad2,
  Heart,
  Music,
  Palette,
  PawPrint,
  Plane,
  Sparkles,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { EXPLORE_THEME_KEYS, type ExploreThemeKey } from '@repo/core';
import { Text } from '@/shared/ui/text';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

const ICONS: Record<ExploreThemeKey, LucideIcon> = {
  long_term: Heart,
  new_friends: Users,
  short_term: Zap,
  verified: BadgeCheck,
  shared_interests: Sparkles,
  travel: Plane,
  foodies: Coffee,
  music_lovers: Music,
  fitness: Dumbbell,
  creatives: Palette,
  gamers: Gamepad2,
  pet_lovers: PawPrint,
};

/** DIS-133: the Explore catalog (`EXPLORE_THEMES`); a tile opens that theme's deck. */
export function ExploreView() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <ScrollView contentContainerClassName="gap-3 px-4 pb-8">
      <Text className="pt-1 text-muted-foreground">{t('discover.explore.subtitle')}</Text>
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {EXPLORE_THEME_KEYS.map((key) => {
          const Icon = ICONS[key];
          return (
            <Pressable
              key={key}
              className="aspect-square w-[48%] justify-between rounded-card bg-accent p-4"
              onPress={() => router.push(routes.explore(key))}
              aria-label={t(`discover.explore.themes.${key}.title`)}
            >
              <View className="size-12 items-center justify-center rounded-full bg-background">
                <Icon size={24} color={colors.primary} />
              </View>
              <View className="gap-1">
                <Text className="text-lg font-extrabold" numberOfLines={2}>
                  {t(`discover.explore.themes.${key}.title`)}
                </Text>
                <Text className="text-sm text-muted-foreground" numberOfLines={2}>
                  {t(`discover.explore.themes.${key}.subtitle`)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
