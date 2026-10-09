import { useRouter } from 'expo-router';
import { RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery } from 'urql';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/components/ui/avatar';
import { useToast } from '@/components/toast';
import { openLegal } from '@/features/legal';
import { ReportableContactsQuery, useSafetyFlow } from '@/features/safety';
import { SettingsRow, SettingsSection } from '@/features/settings';
import { routes } from '@/lib/routes';
import { useThemeColors } from '@/lib/theme';


/** Safety center (Profile → Settings): report someone I unmatched (SAF-13) and the Community Guidelines. */
export default function SafetyCenterScreen() {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const [contacts, refetch] = useQuery({ query: ReportableContactsQuery, requestPolicy: 'cache-and-network' });
  const [reported, setReported] = useState<Set<string>>(new Set());
  // The reported member leaves the list at once; the next fetch drops them too (blocked pairs, SAF-13).
  const safety = useSafetyFlow({
    onDone: (target) => {
      setReported((held) => new Set(held).add(target.userId));
      refetch({ requestPolicy: 'network-only' });
    },
    onError: toast.show,
  });
  const rows = contacts.data?.reportableContacts.filter((c) => !reported.has(c.userId)) ?? [];
  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' });

  let list;
  if (!contacts.data && contacts.fetching) list = <ActivityIndicator className="py-6" color={colors.primary} />;
  else if (!contacts.data) {
    list = (
      <View className="items-center gap-3 py-6">
        <Text className="text-center text-muted-foreground">{t('safety.center.error')}</Text>
        <Button variant="outline" size="sm" onPress={() => refetch({ requestPolicy: 'network-only' })}>
          <RefreshCw size={16} color={colors.primary} />
          <Text>{t('common.retry')}</Text>
        </Button>
      </View>
    );
  } else if (rows.length === 0) list = <Text className="py-4 text-muted-foreground">{t('safety.center.empty')}</Text>;
  else {
    list = rows.map((contact, index) => {
      const name = contact.firstName ?? t('safety.center.someone');
      return (
        <View key={contact.matchId}>
          {index > 0 ? <Separator /> : null}
          <View className="flex-row items-center gap-3 py-3">
            <Avatar url={contact.photo?.url} size={44} />
            <View className="flex-1 gap-0.5">
              <Text className="text-base font-semibold" numberOfLines={1}>
                {name}
              </Text>
              <Text className="text-xs text-muted-foreground">{t('safety.center.ended', { date: date(contact.endedAt) })}</Text>
            </View>
            <Button
              variant="outline"
              size="sm"
              onPress={() => safety.askReport({ userId: contact.userId, matchId: contact.matchId, name, context: 'PAST_CONTACT' })}
            >
              <Text>{t('safety.center.report')}</Text>
            </Button>
          </View>
        </View>
      );
    });
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="gap-6 p-5 pb-12"
        refreshControl={
          <RefreshControl refreshing={!!contacts.data && contacts.fetching} onRefresh={() => refetch({ requestPolicy: 'network-only' })} tintColor={colors.primary} />
        }
      >
        <SettingsSection title={t('safety.center.pastMatches')}>
          <Text className="pt-3 text-sm text-muted-foreground">{t('safety.center.pastMatchesBody')}</Text>
          {list}
        </SettingsSection>
        <SettingsSection>
          <SettingsRow label={t('safety.contacts.title')} onPress={() => router.push(routes.safetyContacts)} />
          <SettingsRow label={t('safety.guidelines')} onPress={() => openLegal('community-guidelines')} />
        </SettingsSection>
      </ScrollView>
      {safety.element}
    </View>
  );
}
