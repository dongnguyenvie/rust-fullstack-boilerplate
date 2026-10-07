import { ActivityIndicator, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useDataExport } from '@/features/settings';
import { errorMessage } from '@/lib/graphql';

/** ACC-145: "Download my data" with the status of the latest export; ready files open in the browser. */
export default function DataExportScreen() {
  const { t, i18n } = useTranslation();
  const { latest, loading, loadError, actionError, busy, request, download, reload } = useDataExport();
  const date = (value?: string | null) =>
    value ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '';

  // The hourly sweep may expire a file while the screen is open.
  const expired = latest?.status === 'READY' && latest.expiresAt != null && new Date(latest.expiresAt) <= new Date();
  const status = expired ? 'EXPIRED' : latest?.status;
  const error = loadError ?? actionError;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-4 p-5 pb-12">
      <Text>{t('settings.dataExport.hint')}</Text>

      {loading ? <ActivityIndicator /> : null}

      {status === 'PENDING' ? <Text>{t('settings.dataExport.pending', { date: date(latest?.requestedAt) })}</Text> : null}
      {status === 'READY' ? <Text>{t('settings.dataExport.ready', { date: date(latest?.expiresAt) })}</Text> : null}
      {status === 'EXPIRED' ? <Text className="text-muted-foreground">{t('settings.dataExport.expired')}</Text> : null}
      {status === 'FAILED' ? <Text className="text-pass">{t('settings.dataExport.failed')}</Text> : null}
      {error ? <Text className="text-sm text-pass">{errorMessage(t, ['settings', 'auth'], error)}</Text> : null}

      {loadError ? (
        <Button variant="outline" onPress={reload}>
          <Text>{t('settings.dataExport.retry')}</Text>
        </Button>
      ) : null}

      {!loading && !loadError && status === 'READY' && latest ? (
        <Button disabled={busy} onPress={() => void download(latest.id)}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text>{t('settings.dataExport.download')}</Text>}
        </Button>
      ) : null}
      {!loading && !loadError && status !== 'READY' ? (
        <Button variant="outline" disabled={busy || status === 'PENDING'} onPress={() => void request()}>
          {busy ? <ActivityIndicator /> : <Text>{t('settings.dataExport.request')}</Text>}
        </Button>
      ) : null}
    </ScrollView>
  );
}
