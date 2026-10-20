import { View, type TextInputProps } from 'react-native';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Props = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** Shows "n / max" under the field. */
  max?: number;
  /** API refusal for this field; shown in red. */
  error?: string | null;
  /** Local text-rule warning while typing. */
  warning?: string | null;
};

/** Labelled input with a counter and the inline error for its field. */
export function ProfileField({
  label,
  value,
  onChangeText,
  max,
  error,
  warning,
  multiline,
  className,
  ...props
}: Props) {
  const length = [...value].length;
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-semibold text-muted-foreground">{label}</Text>
      <Input
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        maxLength={max}
        className={cn(multiline && 'h-32 rounded-md py-3', (error || warning) && 'border-pass', className)}
        textAlignVertical={multiline ? 'top' : undefined}
        aria-label={label}
        {...props}
      />
      <View className="flex-row justify-between gap-2">
        <Text className="flex-1 text-xs text-pass">{error ?? warning ?? ''}</Text>
        {max ? (
          <Text
            className={cn('text-xs text-muted-foreground', length > max && 'text-pass')}
          >{`${length} / ${max}`}</Text>
        ) : null}
      </View>
    </View>
  );
}
