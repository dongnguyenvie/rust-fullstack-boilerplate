import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { isAppleAvailable, isFacebookAvailable } from '@/features/auth';
import type { AuthProvider } from '@/graphql/graphql';
import { SettingsRow, SettingsSection, useIdentities, useSettingsMe } from '@/features/settings';
import { errorMessage } from '@/lib/graphql';

const BRAND = '#6A35F0';

/** ACC-20..22: linked methods with unlink (one must remain), plus linking the missing Google / Apple / Facebook. */
export default function SignInMethodsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { identities, loading } = useSettingsMe();
  const { linkGoogle, linkApple, linkFacebook, unlink, pending } = useIdentities();
  const [apple, setApple] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void isAppleAvailable().then(setApple);
  }, []);

  const has = (provider: AuthProvider) => identities.some((i) => i.provider === provider);

  async function handle(result: Awaited<ReturnType<typeof unlink>>) {
    if (result && !result.ok) setError(errorMessage(t, ['settings', 'auth'], result.error));
  }

  function confirmUnlink(id: string, provider: AuthProvider) {
    setError(null);
    if (identities.length <= 1) return setError(t('settings.errors.LAST_IDENTITY'));
    Alert.alert(t('settings.methods.unlinkTitle', { provider: t(`settings.methods.providers.${provider}`) }), t('settings.methods.unlinkBody'), [
      { text: t('settings.cancel'), style: 'cancel' },
      { text: t('settings.methods.unlink'), style: 'destructive', onPress: async () => handle(await unlink(id)) },
    ]);
  }

  if (loading) return <ActivityIndicator className="mt-10" color={BRAND} />;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-6 p-5">
      <SettingsSection title={t('settings.methods.linked')}>
        {identities.map((identity, index) => (
          <SettingsRowWithSeparator key={identity.id} first={index === 0}>
            <SettingsRow
              label={t(`settings.methods.providers.${identity.provider}`)}
              value={identity.provider === 'PHONE' ? identity.phone : identity.email}
              trailing={
                pending === identity.id ? (
                  <ActivityIndicator color={BRAND} />
                ) : (
                  <Button variant="ghost" size="sm" onPress={() => confirmUnlink(identity.id, identity.provider)}>
                    <Text className="text-pass">{t('settings.methods.unlink')}</Text>
                  </Button>
                )
              }
            />
          </SettingsRowWithSeparator>
        ))}
      </SettingsSection>

      {!has('EMAIL') || !has('PHONE') || !has('GOOGLE') || (apple && !has('APPLE')) || (isFacebookAvailable() && !has('FACEBOOK')) ? (
        <SettingsSection title={t('settings.methods.add')}>
          {!has('EMAIL') ? <SettingsRow label={t('settings.methods.addEmail')} onPress={() => router.push('/settings/email')} /> : null}
          {!has('PHONE') ? <SettingsRow label={t('settings.methods.addPhone')} onPress={() => router.push('/settings/phone')} /> : null}
          {!has('GOOGLE') ? (
            <SettingsRow
              label={t('settings.methods.addGoogle')}
              onPress={async () => {
                setError(null);
                await handle(await linkGoogle());
              }}
              trailing={pending === 'GOOGLE' ? <ActivityIndicator color={BRAND} /> : undefined}
            />
          ) : null}
          {apple && !has('APPLE') ? (
            <SettingsRow
              label={t('settings.methods.addApple')}
              onPress={async () => {
                setError(null);
                await handle(await linkApple());
              }}
              trailing={pending === 'APPLE' ? <ActivityIndicator color={BRAND} /> : undefined}
            />
          ) : null}
          {isFacebookAvailable() && !has('FACEBOOK') ? (
            <SettingsRow
              label={t('settings.methods.addFacebook')}
              onPress={async () => {
                setError(null);
                await handle(await linkFacebook());
              }}
              trailing={pending === 'FACEBOOK' ? <ActivityIndicator color={BRAND} /> : undefined}
            />
          ) : null}
        </SettingsSection>
      ) : null}

      {error ? <Text className="text-center text-sm text-pass">{error}</Text> : null}
      <Text className="text-center text-xs text-muted-foreground">{t('settings.methods.hint')}</Text>
    </ScrollView>
  );
}

function SettingsRowWithSeparator({ first, children }: { first: boolean; children: React.ReactNode }) {
  return (
    <>
      {first ? null : <Separator />}
      {children}
    </>
  );
}
