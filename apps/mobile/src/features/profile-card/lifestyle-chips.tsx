import { LIFESTYLE_FIELDS, type LifestyleField } from '@repo/core';
import {
  Cigarette,
  Dumbbell,
  HandHeart,
  type LucideIcon,
  PawPrint,
  Salad,
  Sparkles,
  Wine,
} from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import type { CardProfile } from './types';

const ICONS: Record<LifestyleField, LucideIcon> = {
  smoking: Cigarette,
  drinking: Wine,
  workout: Dumbbell,
  pets: PawPrint,
  diet: Salad,
  zodiac: Sparkles,
  religion: HandHeart,
};

/** The set lifestyle fields in PRO-80 order; empty when none is set (PRO-86). */
export function lifestyleEntries(profile: CardProfile): { key: LifestyleField; value: string }[] {
  return LIFESTYLE_FIELDS.flatMap(({ key }) => {
    const value = profile[key];
    return value ? [{ key, value }] : [];
  });
}

/** PRO-86: one icon chip per set field. */
export function LifestyleChips({ profile, color }: { profile: CardProfile; color: string }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row flex-wrap gap-2">
      {lifestyleEntries(profile).map(({ key, value }) => {
        const Icon = ICONS[key];
        return (
          <View
            key={key}
            className="flex-row items-center gap-1.5 rounded-full border border-input px-3 py-1"
            aria-label={t(`profile.lifestyle.${key}.title`)}
          >
            <Icon size={14} color={color} />
            <Text className="text-sm">
              {t(`profile.lifestyle.${key}.options.${value}`, { defaultValue: value })}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
