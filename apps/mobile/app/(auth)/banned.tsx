import { useLocalSearchParams, useRouter } from 'expo-router';
import { ShieldAlert } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { authErrorMessage, openLegal, useSubmitBanAppeal } from '@/features/auth';

/** MOD-82: the API's bounds for the appeal message. */
const MESSAGE_MIN = 20;
const MESSAGE_MAX = 2000;
/** Sanction reason keys with a label (admin's SANCTION_REASONS); anything else reads "Other". */
const REASONS = new Set([
  'fake_profile',
  'harassment',
  'inappropriate_messages',
  'inappropriate_photos',
  'offline_behavior',
  'spam_scam',
  'underage',
  'other',
]);
const APPEAL_ERRORS = new Set(['APPEAL_TOKEN_INVALID', 'ALREADY_APPEALED', 'NOT_ELIGIBLE', 'MESSAGE_LENGTH', 'RATE_LIMITED']);

type Params = { code: string; until: string; reasonCategory: string; appealStatus: string; appealToken: string };

/**
 * MOD-89: sign-in was refused with `ACCOUNT_BANNED` or `ACCOUNT_SUSPENDED`. Shows the reason,
 * the Community Guidelines and, depending on `appealStatus`, the appeal form or where the appeal stands.
 */
export default function BannedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<Params>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { submitBanAppeal, fetching } = useSubmitBanAppeal();

  const suspended = params.code === 'ACCOUNT_SUSPENDED';
  const until = params.until ? new Date(params.until).toLocaleDateString() : '';
  const reason = params.reasonCategory && REASONS.has(params.reasonCategory) ? params.reasonCategory : 'other';
  const canAppeal = params.appealStatus === 'NONE' && !!params.appealToken && !sent;
  const length = message.trim().length;

  async function send() {
    if (!params.appealToken) return;
    if (length < MESSAGE_MIN) {
      setError(t('auth.banned.errors.MESSAGE_LENGTH', { min: MESSAGE_MIN }));
      return;
    }
    setError(null);
    const result = await submitBanAppeal(params.appealToken, message.trim());
    if (result.ok) return setSent(true);
    setError(
      APPEAL_ERRORS.has(result.error.code)
        ? t(`auth.banned.errors.${result.error.code}`, { min: MESSAGE_MIN })
        : authErrorMessage(t, result.error),
    );
  }

  const leave = () => (router.canGoBack() ? router.dismissAll() : router.replace('/(auth)/welcome'));

  function status() {
    if (sent) return t('auth.banned.sent');
    if (params.appealStatus === 'PENDING') return t('auth.banned.pending');
    if (params.appealStatus === 'UPHELD') return t('auth.banned.upheld');
    if (params.appealStatus === 'NONE' || params.appealStatus === 'OVERTURNED') return null;
    return t('auth.banned.unavailable');
  }
  const statusText = status();

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerClassName="grow gap-4 px-6 py-8" keyboardShouldPersistTaps="handled">
          <View className="items-center gap-4">
            <View className="size-20 items-center justify-center rounded-full bg-accent">
              <ShieldAlert size={40} color="#6A35F0" />
            </View>
            <Text className="text-center font-display text-2xl">
              {suspended ? t('auth.banned.suspendedTitle', { date: until }) : t('auth.banned.title')}
            </Text>
            <Text className="text-center text-muted-foreground">
              {t('auth.banned.reason', { reason: t(`auth.banned.reasons.${reason}`) })}
            </Text>
            <Text className="text-center font-semibold text-primary underline" onPress={() => openLegal('community-guidelines')}>
              {t('auth.banned.guidelines')}
            </Text>
          </View>

          {statusText ? <Text className="text-center">{statusText}</Text> : null}
          {params.appealStatus === 'UNAVAILABLE' && !sent ? (
            <Text className="text-center font-semibold text-primary underline" onPress={() => router.push('/support')}>
              {t('auth.banned.contactSupport')}
            </Text>
          ) : null}

          {canAppeal ? (
            <View className="gap-2">
              <Text className="font-semibold">{t('auth.banned.appealTitle')}</Text>
              <Text className="text-sm text-muted-foreground">{t('auth.banned.appealHint')}</Text>
              <TextInput
                value={message}
                onChangeText={setMessage}
                multiline
                maxLength={MESSAGE_MAX}
                textAlignVertical="top"
                placeholder={t('auth.banned.placeholder')}
                aria-label={t('auth.banned.appealTitle')}
                className="min-h-40 rounded-lg border border-input bg-background p-4 text-base text-foreground"
                placeholderClassName="text-muted-foreground"
              />
              <Text className="self-end text-xs text-muted-foreground">
                {message.length} / {MESSAGE_MAX}
              </Text>
              {error ? <Text className="text-sm text-pass">{error}</Text> : null}
            </View>
          ) : null}
        </ScrollView>
        <View className="gap-2 px-6 pb-6">
          {canAppeal ? (
            <Button variant="primary" size="lg" disabled={fetching} onPress={send}>
              {fetching ? <ActivityIndicator color="#FFFFFF" /> : null}
              <Text>{t('auth.banned.submit')}</Text>
            </Button>
          ) : null}
          <Button variant="ghost" onPress={leave}>
            <Text>{t('auth.banned.close')}</Text>
          </Button>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
