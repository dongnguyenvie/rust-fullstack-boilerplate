import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export type DiscoverSegment = 'deck' | 'picks' | 'explore';

const SEGMENTS: DiscoverSegment[] = ['deck', 'picks', 'explore'];

/** DIS-133: "For you · Top Picks · Explore" under the Discover title. */
export function DiscoverSegments({ value, onChange }: { value: DiscoverSegment; onChange: (segment: DiscoverSegment) => void }) {
  const { t } = useTranslation();
  return (
    <View className="mx-4 mb-2 flex-row rounded-full bg-muted p-1" role="tablist">
      {SEGMENTS.map((segment) => {
        const selected = segment === value;
        return (
          <Pressable
            key={segment}
            role="tab"
            aria-selected={selected}
            className={cn('flex-1 items-center rounded-full py-2', selected && 'bg-background shadow-sm shadow-black/10')}
            onPress={() => onChange(segment)}
          >
            <Text className={cn('text-sm font-semibold', selected ? 'text-brand' : 'text-muted-foreground')}>
              {t(`discover.segments.${segment}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
