import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/shared/ui/text';
import { cn } from '@/shared/utils/cn';

export type DiscoverSegment = 'deck' | 'picks' | 'explore';

const SEGMENTS: DiscoverSegment[] = ['deck', 'picks', 'explore'];

/** DIS-133: the "For you · Top Picks · Explore" pill switch in the Discover header (mockup `.seg`). */
export function DiscoverSegments({
  value,
  onChange,
}: {
  value: DiscoverSegment;
  onChange: (segment: DiscoverSegment) => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="shrink flex-row gap-1 rounded-full border border-border bg-muted p-1" role="tablist">
      {SEGMENTS.map((segment) => {
        const selected = segment === value;
        // `shadow-sm` sets CSS variables, so it is there from the first render (see TabsTrigger).
        return (
          <Pressable
            key={segment}
            role="tab"
            aria-selected={selected}
            className={cn(
              'items-center rounded-full px-3 py-1.5 shadow-sm',
              selected ? 'bg-card shadow-black/10' : 'shadow-transparent',
            )}
            onPress={() => onChange(segment)}
          >
            <Text
              className={cn('text-xs font-bold', selected ? 'text-foreground' : 'text-muted-foreground')}
              numberOfLines={1}
            >
              {t(`discover.segments.${segment}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
