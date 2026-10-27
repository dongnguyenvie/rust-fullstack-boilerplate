import { INTERESTS, PROFILE_LIMITS } from '@repo/core';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/shared/ui/text';
import { cn } from '@/shared/utils/cn';

/** PRO-31, PRO-37: chips for the fixed catalog; at most 5 selected, the rest disabled once full. */
export function InterestPicker({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const { t } = useTranslation();
  const full = value.length >= PROFILE_LIMITS.interestsMax;

  function toggle(key: string) {
    if (value.includes(key)) onChange(value.filter((k) => k !== key));
    else if (!full) onChange([...value, key]);
  }

  return (
    <View className="gap-2">
      <Text className="text-sm text-muted-foreground">
        {t('profile.edit.interestsCount', { count: value.length, max: PROFILE_LIMITS.interestsMax })}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {INTERESTS.map((key) => {
          const selected = value.includes(key);
          const disabled = !selected && full;
          return (
            <Pressable
              key={key}
              className={cn(
                'rounded-full border px-3 py-1.5',
                selected ? 'border-primary bg-accent' : 'border-input',
                disabled && 'opacity-40',
              )}
              onPress={() => toggle(key)}
              disabled={disabled}
              role="checkbox"
              aria-checked={selected}
            >
              <Text className={cn('text-sm', selected && 'font-semibold text-primary')}>
                {t(`profile.interests.${key}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
