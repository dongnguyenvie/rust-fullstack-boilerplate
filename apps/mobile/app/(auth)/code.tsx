import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { authErrorMessage, useRequestEmailOtp, useRequestPhoneOtp, useVerifyEmailOtp, useVerifyPhoneOtp } from '@/features/auth';

const CODE_LENGTH = 6;

function secondsUntil(iso: string | undefined, now: number) {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 1000));
}

export default function CodeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    email?: string;
    phone?: string;
    country?: string;
    label?: string;
    challengeId: string;
    resendAvailableAt: string;
  }>();
  // ACC-152: the same screen serves the SMS code; `phone` marks that flow.
  const isPhone = !!params.phone;
  const [challengeId, setChallengeId] = useState(params.challengeId);
  const [resendAt, setResendAt] = useState(params.resendAvailableAt);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Locked or expired challenge: only a new code helps (ACC-4, ACC-6).
  const [dead, setDead] = useState(false);
  const [now, setNow] = useState(Date.now());
  const { requestEmailOtp, fetching: resending } = useRequestEmailOtp();
  const { requestPhoneOtp, fetching: resendingPhone } = useRequestPhoneOtp();
  const { verifyEmailOtp, fetching: verifyingEmail } = useVerifyEmailOtp();
  const { verifyPhoneOtp, fetching: verifyingPhone } = useVerifyPhoneOtp();
  const verifying = verifyingEmail || verifyingPhone;
  const wait = secondsUntil(resendAt, now);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [wait > 0]);

  async function verify(value: string) {
    if (value.length !== CODE_LENGTH || dead) return;
    setError(null);
    const result = isPhone ? await verifyPhoneOtp(challengeId, value) : await verifyEmailOtp(challengeId, value);
    // On success the root layout routes on the new session.
    if (result.ok) return;
    setCode('');
    setError(authErrorMessage(t, result.error));
    if (result.error.code === 'OTP_LOCKED' || result.error.code === 'OTP_EXPIRED') setDead(true);
  }

  async function resend() {
    setError(null);
    const result = isPhone ? await requestPhoneOtp(params.phone ?? '', params.country ?? 'VN') : await requestEmailOtp(params.email ?? '');
    if (!result.ok) {
      setError(authErrorMessage(t, result.error));
      if (result.error.retryAfterSeconds) setResendAt(new Date(Date.now() + result.error.retryAfterSeconds * 1000).toISOString());
      return;
    }
    setChallengeId(result.challengeId);
    setResendAt(result.resendAvailableAt);
    setNow(Date.now());
    setDead(false);
    setCode('');
  }

  function onChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) verify(digits);
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className="flex-1 gap-6 px-6 pt-2">
          <Pressable className="size-10 justify-center" onPress={() => router.back()} aria-label={t('auth.back')}>
            <ArrowLeft size={24} color="#363636" />
          </Pressable>
          <View className="gap-2">
            <Text className="text-3xl font-extrabold">{t('auth.code.title')}</Text>
            <Text className="text-muted-foreground">{isPhone ? t('auth.code.subtitlePhone', { phone: params.label }) : t('auth.code.subtitle', { email: params.email })}</Text>
          </View>
          <Input
            value={code}
            onChangeText={onChange}
            placeholder="000000"
            className="text-center text-2xl tracking-[8px]"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
            maxLength={CODE_LENGTH}
            autoFocus
            editable={!dead && !verifying}
          />
          {error ? <Text className="text-pass">{error}</Text> : null}
          <Button variant="ghost" disabled={wait > 0 || resending || resendingPhone} onPress={resend}>
            {resending || resendingPhone ? <ActivityIndicator /> : null}
            <Text className="text-brand">{wait > 0 ? t('auth.code.resendIn', { seconds: wait }) : t('auth.code.resend')}</Text>
          </Button>
        </View>
        <View className="px-6 pb-6">
          <Button size="lg" disabled={code.length !== CODE_LENGTH || verifying || dead} onPress={() => verify(code)}>
            {verifying ? <ActivityIndicator color="#FFFFFF" /> : null}
            <Text>{t('auth.code.submit')}</Text>
          </Button>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
