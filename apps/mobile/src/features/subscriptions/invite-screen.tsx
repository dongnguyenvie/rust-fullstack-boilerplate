import { useState } from 'react';
import { ActivityIndicator, ScrollView, Share, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/graphql';
import { useInvite } from './use-invite';

/** Settings → Invite friends: share the link, see reward progress, enter a friend's code (SUB-36). */
export function InviteScreen() {
  const { t } = useTranslation();
  const { invite, status, busy, refresh, apply } = useInvite();
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === 'loading') return <ActivityIndicator className="mt-10" />;
  if (!invite) {
    return (
      <View className="items-center gap-3 p-6">
        <Text className="text-center text-muted-foreground">{t('invite.error')}</Text>
        <Button variant="outline" onPress={() => void refresh()}>
          <Text>{t('subscriptions.retry')}</Text>
        </Button>
      </View>
    );
  }

  async function onApply() {
    setError(null);
    const result = await apply(code.trim());
    setApplied(result.ok);
    if (!result.ok) setError(errorMessage(t, 'invite', result.error));
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-6 p-5 pb-12">
      <Text className="text-muted-foreground">{t('invite.hint', { days: invite.rewardDays })}</Text>
      <View className="gap-1 rounded-card bg-muted p-4">
        <Text className="text-sm text-muted-foreground">{t('invite.yourCode')}</Text>
        <Text className="text-2xl font-bold tracking-widest">{invite.code}</Text>
      </View>
      <Button onPress={() => void Share.share({ message: t('invite.shareMessage', { link: invite.link }), url: invite.link })}>
        <Text>{t('invite.share')}</Text>
      </Button>
      <View className="gap-1">
        <Text className="font-semibold">{t('invite.progress', { done: invite.rewardedCount, max: invite.maxRewards })}</Text>
        {invite.pendingCount > 0 ? <Text className="text-sm text-muted-foreground">{t('invite.pending', { count: invite.pendingCount })}</Text> : null}
      </View>
      {invite.canApplyCode || applied || invite.invited ? (
        <View className="gap-3">
          <Text className="font-semibold">{t('invite.haveCode')}</Text>
          {applied ? (
            <Text className="text-sm">{t('invite.applied')}</Text>
          ) : invite.invited ? (
            <Text className="text-sm text-muted-foreground">{t('invite.invitedNote')}</Text>
          ) : (
            <>
              <Input value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={16} placeholder={t('invite.enterCode')} />
              <Button variant="outline" disabled={busy || !code.trim()} onPress={() => void onApply()}>
                {busy ? <ActivityIndicator /> : <Text>{t('invite.apply')}</Text>}
              </Button>
            </>
          )}
          {error ? <Text className="text-sm text-pass">{error}</Text> : null}
        </View>
      ) : null}
    </ScrollView>
  );
}
