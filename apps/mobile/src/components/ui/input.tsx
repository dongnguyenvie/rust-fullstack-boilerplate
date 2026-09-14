import { TextInput, type TextInputProps } from 'react-native';
import { cn } from '@/lib/utils';

function Input({ className, placeholderClassName, ...props }: TextInputProps & { placeholderClassName?: string }) {
  return (
    <TextInput
      className={cn(
        'h-12 w-full rounded-full border border-input bg-background px-5 text-base text-foreground',
        props.editable === false && 'opacity-50',
        className,
      )}
      placeholderClassName={cn('text-muted-foreground', placeholderClassName)}
      {...props}
    />
  );
}

export { Input };
