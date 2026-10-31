import { useTranslation } from 'react-i18next';
import { useIcebreakers as useIcebreakersQuery } from '@/core/api/__generated__/chats/chats';

/** CHA-50: three suggested openers in the member's language; none while they load or when the call fails. */
export function useIcebreakers(conversationId: string) {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'vi' ? 'vi' : 'en';
  const q = useIcebreakersQuery(conversationId, { locale });
  return q.data?.icebreakers ?? [];
}
