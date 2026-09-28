import { useRouter } from 'expo-router';
import { Apple, Flame, Mail, Phone } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Trans, useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { isAppleAvailable, isFacebookAvailable, openLegal, useSocialSignIn } from '@/features/auth';
import { AnalyticsEvent, track } from '@/lib/observability';

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const { signInWithApple, signInWithGoogle, signInWithFacebook, pending, error } = useSocialSignIn();

  useEffect(() => {
    isAppleAvailable().then(setAppleAvailable, () => setAppleAvailable(false));
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-brand">
      <View className="flex-1 items-center justify-center gap-4 px-8">
        <View className="size-24 items-center justify-center rounded-full bg-white shadow-lg shadow-black/30">
          <Flame size={48} color="#7444C0" />
        </View>
        <Text className="text-4xl font-extrabold text-white">{t('common.appName')}</Text>
        <Text className="text-xl font-semibold text-white">{t('auth.welcome.tagline')}</Text>
        <Text className="text-center text-white/80">{t('auth.welcome.subtitle')}</Text>
      </View>
      <View className="gap-3 px-8 pb-6">
        {error ? <Text className="text-center font-semibold text-white">{error}</Text> : null}
        {appleAvailable ? (
          <Button size="lg" className="bg-black" disabled={pending !== null} onPress={signInWithApple}>
            {pending === 'apple' ? <ActivityIndicator color="#FFFFFF" /> : <Apple size={20} color="#FFFFFF" />}
            <Text className="text-white">{t('auth.welcome.apple')}</Text>
          </Button>
        ) : null}
        <Button size="lg" className="bg-white" disabled={pending !== null} onPress={signInWithGoogle}>
          {pending === 'google' ? <ActivityIndicator color="#7444C0" /> : <Text className="text-lg font-extrabold text-brand">G</Text>}
          <Text className="text-brand">{t('auth.welcome.google')}</Text>
        </Button>
        {isFacebookAvailable() ? (
          <Button size="lg" className="bg-[#1877F2]" disabled={pending !== null} onPress={signInWithFacebook}>
            {pending === 'facebook' ? <ActivityIndicator color="#FFFFFF" /> : <Text className="text-lg font-extrabold text-white">f</Text>}
            <Text className="text-white">{t('auth.welcome.facebook')}</Text>
          </Button>
        ) : null}
        <Button
          variant="outline"
          size="lg"
          className="border-white bg-transparent"
          disabled={pending !== null}
          onPress={() => {
            track(AnalyticsEvent.SIGN_IN_STARTED, { method: 'email' });
            router.push('/(auth)/email');
          }}
        >
          <Mail size={20} color="#FFFFFF" />
          <Text className="text-white">{t('auth.welcome.email')}</Text>
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="border-white bg-transparent"
          disabled={pending !== null}
          onPress={() => {
            track(AnalyticsEvent.SIGN_IN_STARTED, { method: 'phone' });
            router.push('/(auth)/phone');
          }}
        >
          <Phone size={20} color="#FFFFFF" />
          <Text className="text-white">{t('auth.welcome.phone')}</Text>
        </Button>
        <Text className="pt-2 text-center text-xs text-white/80">
          <Trans
            t={t}
            i18nKey="auth.welcome.legal"
            components={{
              terms: <Text className="text-xs font-semibold text-white underline" onPress={() => openLegal('terms')} />,
              privacy: <Text className="text-xs font-semibold text-white underline" onPress={() => openLegal('privacy')} />,
            }}
          />
        </Text>
        <Text className="text-center text-xs font-semibold text-white/80 underline" onPress={() => router.push('/support')}>
          {t('auth.welcome.support')}
        </Text>
      </View>
    </SafeAreaView>
  );
}
