import { DELETE_ACCOUNT_REASON_MAX } from '@repo/core';
import { useState } from 'react';
import { ActivityIndicator, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useDeleteAccount } from '@/features/settings';
import { errorMessage } from '@/lib/graphql';

/** ACC-60..62, ACC-104: explains the 30-day window, optional reason, confirm → `deleteAccount` → Welcome. */
export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const { deleteAccount, fetching } = useDeleteAccount();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    const result = await deleteAccount(reason);
    // On success the session is cleared and the root layout opens Welcome.
    if (!result.ok) setError(errorMessage(t, ['settings', 'auth'], result.error));
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-4 p-5" keyboardShouldPersistTaps="handled">
      <Text className="font-display text-2xl">{t('settings.delete.heading')}</Text>
      <Text>{t('settings.delete.body')}</Text>
      <Text>{t('settings.delete.restore')}</Text>
      <Text className="text-muted-foreground">{t('settings.delete.subscription')}</Text>
      <Text className="text-sm font-semibold text-muted-foreground">{t('settings.delete.reasonLabel')}</Text>
      <Input
        value={reason}
        onChangeText={setReason}
        placeholder={t('settings.delete.reasonPlaceholder')}
        multiline
        maxLength={DELETE_ACCOUNT_REASON_MAX}
        className="h-28 rounded-md py-3"
        textAlignVertical="top"
        aria-label={t('settings.delete.reasonLabel')}
      />
      {error ? <Text className="text-sm text-pass">{error}</Text> : null}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" disabled={fetching}>
            {fetching ? <ActivityIndicator color="#FFFFFF" /> : <Text>{t('settings.delete.submit')}</Text>}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('settings.delete.confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('settings.delete.confirmBody')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>{t('common.cancel')}</Text>
            </AlertDialogCancel>
            <AlertDialogAction className="bg-pass" onPress={() => void submit()}>
              <Text>{t('settings.delete.confirm')}</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ScrollView>
  );
}
