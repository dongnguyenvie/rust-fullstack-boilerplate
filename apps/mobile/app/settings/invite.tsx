import { useState } from 'react';
import { ActivityIndicator, ScrollView, Share, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/graphql';
import { useInvite } from '@/features/subscriptions';

/** Settings → Invite friends: share the link, see reward progress, enter a friend's code (SUB-36). */
export default function InviteScreen() {
  const { t } = useTranslation();
  const { invite, status, error: loadError, pending: busy, reload, apply } = useInvite();
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === 'loading') return <ActivityIndicator className="mt-10" />;
  if (!invite) {
    return (
      <LoadError
        title={t('subscriptions.invite.error')}
        error={loadError}
        ns="subscriptions.invite"
        onRetry={() => void reload()}
      />
    );
  }

  async function onApply() {
    setError(null);
    const result = await apply(code.trim());
    setApplied(result.ok);
    if (!result.ok) setError(errorMessage(t, 'subscriptions.invite', result.error));
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="bg-background"
      contentContainerClassName="gap-6 p-5 pb-12"
    >
      <Text className="text-muted-foreground">
        {t('subscriptions.invite.hint', { days: invite.rewardDays })}
      </Text>
      <View className="gap-1 rounded-card bg-muted p-4">
        <Text className="text-sm text-muted-foreground">{t('subscriptions.invite.yourCode')}</Text>
        <Text className="text-2xl font-bold tracking-widest">{invite.code}</Text>
      </View>
      <Button
        onPress={() =>
          void Share.share({
            message: t('subscriptions.invite.shareMessage', { link: invite.link }),
            url: invite.link,
          })
        }
      >
        <Text>{t('subscriptions.invite.share')}</Text>
      </Button>
      <View className="gap-1">
        <Text className="font-semibold">
          {t('subscriptions.invite.progress', { done: invite.rewardedCount, max: invite.maxRewards })}
        </Text>
        {invite.pendingCount > 0 ? (
          <Text className="text-sm text-muted-foreground">
            {t('subscriptions.invite.pending', { count: invite.pendingCount })}
          </Text>
        ) : null}
      </View>
      {invite.canApplyCode || applied || invite.invited ? (
        <View className="gap-3">
          <Text className="font-semibold">{t('subscriptions.invite.haveCode')}</Text>
          {applied ? (
            <Text className="text-sm">{t('subscriptions.invite.applied')}</Text>
          ) : invite.invited ? (
            <Text className="text-sm text-muted-foreground">{t('subscriptions.invite.invitedNote')}</Text>
          ) : (
            <>
              <Input
                value={code}
                onChangeText={(v) => setCode(v.toUpperCase())}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={16}
                placeholder={t('subscriptions.invite.enterCode')}
              />
              <Button variant="outline" disabled={busy || !code.trim()} onPress={() => void onApply()}>
                {busy ? <ActivityIndicator /> : <Text>{t('subscriptions.invite.apply')}</Text>}
              </Button>
            </>
          )}
          {error ? <Text className="text-sm text-pass">{error}</Text> : null}
        </View>
      ) : null}
    </ScrollView>
  );
}
