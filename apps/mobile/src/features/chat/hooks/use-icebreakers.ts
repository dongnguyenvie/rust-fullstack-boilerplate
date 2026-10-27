import { useTranslation } from 'react-i18next';
import { useQuery } from 'urql';
import { IcebreakersDocument } from '@/graphql';

/** CHA-50: three suggested openers in the member's language; none while they load or when the call fails. */
export function useIcebreakers(conversationId: string) {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'vi' ? 'vi' : 'en';
  const [{ data }] = useQuery({
    query: IcebreakersDocument,
    variables: { input: { conversationId, locale } },
    requestPolicy: 'cache-first',
  });
  return data?.icebreakers.icebreakers ?? [];
}
