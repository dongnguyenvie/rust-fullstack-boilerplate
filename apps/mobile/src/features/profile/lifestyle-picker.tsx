import { LIFESTYLE_FIELDS, type Lifestyle } from '@repo/core';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/shared/ui/text';
import { cn } from '@/shared/utils/cn';

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      className={cn(
        'rounded-full border px-3 py-1.5',
        selected ? 'border-primary bg-accent' : 'border-input',
      )}
      onPress={onPress}
      role="radio"
      aria-checked={selected}
    >
      <Text className={cn('text-sm', selected && 'font-semibold text-primary')}>{label}</Text>
    </Pressable>
  );
}

/** PRO-85: one single-choice chip row per lifestyle field; "Prefer not to say" is null (PRO-82). */
export function LifestylePicker({
  value,
  onChange,
}: {
  value: Lifestyle;
  onChange: (next: Lifestyle) => void;
}) {
  const { t } = useTranslation();

  return (
    <View className="gap-5">
      <Text className="text-sm text-muted-foreground">{t('profile.lifestyle.hint')}</Text>
      {LIFESTYLE_FIELDS.map(({ key, options }) => (
        <View key={key} className="gap-2" role="radiogroup" aria-label={t(`profile.lifestyle.${key}.title`)}>
          <Text className="font-semibold">{t(`profile.lifestyle.${key}.title`)}</Text>
          <View className="flex-row flex-wrap gap-2">
            <Chip
              label={t('profile.lifestyle.preferNotToSay')}
              selected={value[key] === null}
              onPress={() => onChange({ ...value, [key]: null })}
            />
            {options.map((option) => (
              <Chip
                key={option}
                label={t(`profile.lifestyle.${key}.options.${option}`)}
                selected={value[key] === option}
                onPress={() => onChange({ ...value, [key]: option })}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}
