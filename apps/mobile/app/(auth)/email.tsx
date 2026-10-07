import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useThemeColors } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { useRequestEmailOtp } from '@/features/auth';
import { errorMessage } from '@/lib/graphql';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EmailScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { requestEmailOtp, fetching } = useRequestEmailOtp();
  const trimmed = email.trim().toLowerCase();

  async function submit() {
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError(t('auth.errors.INVALID_EMAIL'));
      return;
    }
    setError(null);
    const result = await requestEmailOtp(trimmed);
    if (!result.ok) {
      setError(errorMessage(t, 'auth', result.error));
      return;
    }
    router.push({
      pathname: '/(auth)/code',
      params: { email: trimmed, challengeId: result.value.challengeId, resendAvailableAt: result.value.resendAvailableAt },
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className="flex-1 gap-6 px-6 pt-2">
          <Pressable className="size-10 justify-center" onPress={() => router.back()} aria-label={t('auth.back')}>
            <ArrowLeft size={24} color={colors.ink} />
          </Pressable>
          <View className="gap-2">
            <Text className="font-display text-3xl">{t('auth.email.title')}</Text>
            <Text className="text-muted-foreground">{t('auth.email.subtitle')}</Text>
          </View>
          <Input
            value={email}
            onChangeText={setEmail}
            placeholder={t('auth.email.placeholder')}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          {error ? <Text className="text-pass">{error}</Text> : null}
        </View>
        <View className="px-6 pb-6">
          <Button variant="primary" size="lg" disabled={fetching || trimmed.length === 0} onPress={submit}>
            {fetching ? <ActivityIndicator color="#FFFFFF" /> : null}
            <Text>{t('auth.email.submit')}</Text>
          </Button>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
