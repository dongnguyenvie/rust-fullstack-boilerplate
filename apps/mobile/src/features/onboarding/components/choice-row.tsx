import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Text } from '@/shared/ui/text';
import { cn } from '@/shared/utils/cn';
import { COLORS } from '@/shared/theme/colors';

/** A full-width option for single (radio) or multi (checkbox) choice steps. */
export function ChoiceRow({
  label,
  selected,
  multi,
  onPress,
}: {
  label: string;
  selected: boolean;
  multi?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      className={cn(
        'h-14 flex-row items-center justify-between rounded-lg border-[1.5px] bg-card px-5',
        selected ? 'border-plum-500 bg-accent' : 'border-border',
      )}
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      onPress={onPress}
    >
      <Text className={cn('text-base font-semibold', selected && 'text-primary')}>{label}</Text>
      <View
        className={cn(
          'size-6 items-center justify-center border-2',
          multi ? 'rounded-md' : 'rounded-full',
          selected ? 'border-primary bg-primary' : 'border-input',
        )}
      >
        {selected ? <Check size={14} color={COLORS.white} /> : null}
      </View>
    </Pressable>
  );
}
