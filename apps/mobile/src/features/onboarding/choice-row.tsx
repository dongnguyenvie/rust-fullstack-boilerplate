import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A full-width option for single (radio) or multi (checkbox) choice steps. */
export function ChoiceRow({ label, selected, multi, onPress }: { label: string; selected: boolean; multi?: boolean; onPress: () => void }) {
  return (
    <Pressable
      className={cn('h-14 flex-row items-center justify-between rounded-full border-2 px-6', selected ? 'border-brand bg-brand/10' : 'border-input')}
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      onPress={onPress}
    >
      <Text className={cn('text-lg font-semibold', selected && 'text-brand')}>{label}</Text>
      <View className={cn('size-6 items-center justify-center border-2', multi ? 'rounded-md' : 'rounded-full', selected ? 'border-brand bg-brand' : 'border-input')}>
        {selected ? <Check size={14} color="#FFFFFF" /> : null}
      </View>
    </Pressable>
  );
}
