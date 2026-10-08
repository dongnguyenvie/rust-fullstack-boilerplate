import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const MUTED = '#7A718B';

/** A tappable settings line: optional icon, label, optional value on the right, chevron unless `trailing` replaces it. */
export function SettingsRow({
  icon,
  label,
  value,
  onPress,
  trailing,
  destructive,
}: {
  icon?: ReactNode;
  label: string;
  value?: string | null;
  onPress?: () => void;
  trailing?: ReactNode;
  destructive?: boolean;
}) {
  return (
    <Pressable className="min-h-12 flex-row items-center gap-3 py-2 active:opacity-70" onPress={onPress} disabled={!onPress} role={onPress ? 'button' : undefined}>
      {icon}
      <Text className={cn('flex-1 text-base', destructive && 'font-semibold text-pass')}>{label}</Text>
      {value ? (
        <Text className="max-w-[55%] text-sm text-muted-foreground" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {trailing ?? (onPress && !destructive ? <ChevronRight size={18} color={MUTED} /> : null)}
    </Pressable>
  );
}

export function SettingsSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View className="gap-1">
      {title ? <Text className="px-1 text-xs font-semibold uppercase text-muted-foreground">{title}</Text> : null}
      <View className="rounded-lg border border-border bg-card px-4 py-1">{children}</View>
    </View>
  );
}
