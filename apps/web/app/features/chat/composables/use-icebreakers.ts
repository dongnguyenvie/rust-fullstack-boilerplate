import { useQuery } from 'villus';
import { IcebreakersDocument } from '~/graphql';
import { computed } from 'vue';
import { useI18n } from '#imports';

/** CHA-50: three suggested openers for an empty conversation, in the UI locale. */
export function useIcebreakers(conversationId: () => string) {
  const { locale } = useI18n();
  const { data } = useQuery({
    query: IcebreakersDocument,
    variables: computed(() => ({
      input: { conversationId: conversationId(), locale: locale.value === 'vi' ? 'vi' : 'en' },
    })),
  });
  return { items: computed(() => data.value?.icebreakers.icebreakers ?? []) };
}
