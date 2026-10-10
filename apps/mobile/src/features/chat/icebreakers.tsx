import { View, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery } from 'urql';
import { Text } from '@/components/ui/text';
import { IcebreakersDocument } from '@/graphql';

/** CHA-50: three suggested openers in an empty conversation; a tap fills the composer. */
export function Icebreakers({ conversationId, onPick }: { conversationId: string; onPick: (text: string) => void }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'vi' ? 'vi' : 'en';
  const [{ data }] = useQuery({ query: IcebreakersDocument, variables: { input: { conversationId, locale } } });
  const items = data?.icebreakers.icebreakers ?? [];
  if (!items.length) return null;
  return (
    <View className="w-full gap-2">
      <Text className="text-center text-sm text-muted-foreground">{t('chat.icebreakers')}</Text>
      {items.map((item) => (
        <Pressable
          key={item.key}
          className="rounded-2xl border border-primary/40 bg-accent px-4 py-3 active:bg-primary/15"
          onPress={() => onPick(item.text)}
          aria-label={item.text}
        >
          <Text className="text-base text-foreground">{item.text}</Text>
        </Pressable>
      ))}
    </View>
  );
}
