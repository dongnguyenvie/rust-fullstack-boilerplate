import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ReportContext } from '@repo/core';
import { Button } from '@/shared/ui/button';
import { Separator } from '@/shared/ui/separator';
import { Text } from '@/shared/ui/text';
import { Avatar } from '@/shared/ui/avatar';
import { openLegal } from '@/features/legal';
import { useReportableContacts } from '../hooks/use-reportable-contacts';
import { useSafetyFlow } from '../hooks/use-safety-flow';
import { SettingsRow, SettingsSection } from '@/features/settings';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { formatDate } from '@/shared/utils/format-date';
import { LoadError } from '@/shared/components/load-error';

/** Safety center (Profile → Settings): report someone I unmatched (SAF-13) and the Community Guidelines. */
export function SafetyCenterScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const contacts = useReportableContacts();
  const [reported, setReported] = useState<Set<string>>(new Set());
  // The reported member leaves the list at once; the next fetch drops them too (blocked pairs, SAF-13).
  const safety = useSafetyFlow({
    onDone: (target) => {
      setReported((held) => new Set(held).add(target.userId));
      contacts.reload();
    },
  });
  const rows = contacts.contacts?.filter((c) => !reported.has(c.userId)) ?? [];
  const date = (iso: string) => formatDate(iso);

  let list;
  if (contacts.loading) list = <ActivityIndicator className="py-6" color={colors.primary} />;
  else if (!contacts.contacts) {
    list = (
      <LoadError
        title={t('safety.center.error')}
        error={contacts.error}
        ns="safety"
        onRetry={contacts.reload}
      />
    );
  } else if (rows.length === 0)
    list = <Text className="py-4 text-muted-foreground">{t('safety.center.empty')}</Text>;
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
              <Text className="text-xs text-muted-foreground">
                {t('safety.center.ended', { date: date(contact.endedAt) })}
              </Text>
            </View>
            <Button
              variant="outline"
              size="sm"
              onPress={() =>
                safety.askReport({
                  userId: contact.userId,
                  matchId: contact.matchId,
                  name,
                  context: ReportContext.PAST_CONTACT,
                })
              }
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
          <RefreshControl
            refreshing={contacts.refreshing}
            onRefresh={contacts.reload}
            tintColor={colors.primary}
          />
        }
      >
        <SettingsSection title={t('safety.center.pastMatches')}>
          <Text className="pt-3 text-sm text-muted-foreground">{t('safety.center.pastMatchesBody')}</Text>
          {list}
        </SettingsSection>
        <SettingsSection>
          <SettingsRow
            label={t('safety.contacts.title')}
            onPress={() => router.push(routes.safetyContacts)}
          />
          <SettingsRow label={t('safety.guidelines')} onPress={() => openLegal('community-guidelines')} />
        </SettingsSection>
      </ScrollView>
      {safety.element}
    </View>
  );
}
