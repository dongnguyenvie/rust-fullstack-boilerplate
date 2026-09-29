import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { nationalDigits, PhoneField, usePhoneCountries } from '@/features/auth';
import type { Locale } from '@/features/i18n';
import { settingsErrorMessage, usePhoneChange, useSettingsMe } from '@/features/settings';

const CODE_LENGTH = 6;

/** ACC-157, ACC-158: link or change the phone number; the code goes to the new number. */
export default function ChangePhoneScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { phone: current } = useSettingsMe();
  const { request, confirm, fetching } = usePhoneChange();
  const countries = usePhoneCountries();
  const [picked, setPicked] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const country = countries.find((c) => c.code === picked) ?? countries[0];
  const phone = nationalDigits(value);

  useEffect(() => {
    if (!sent) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sent]);

  async function send() {
    setError(null);
    if (phone.replace(/\D/g, '').length < 6) return setError(t('auth.errors.INVALID_PHONE'));
    const result = await request(phone, country.code, i18n.language as Locale);
    if (!result.ok) return setError(settingsErrorMessage(t, result.error));
    setSent(true);
    setCode('');
    setResendAt(new Date(result.resendAvailableAt).getTime());
    setNow(Date.now());
  }

  async function submit(digits: string) {
    setError(null);
    const result = await confirm(digits);
    if (!result.ok) return setError(settingsErrorMessage(t, result.error));
    router.back();
  }

  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const label = phone.startsWith('+') ? phone : `+${country.dialCode} ${phone}`;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-4 p-5" keyboardShouldPersistTaps="handled">
      {!sent ? (
        <>
          <Text className="text-muted-foreground">{current ? t('settings.phone.current', { phone: current }) : t('settings.phone.none')}</Text>
          <PhoneField
            countries={countries}
            country={country}
            onCountry={(c) => setPicked(c.code)}
            value={value}
            onValue={setValue}
            placeholder={t('auth.phone.placeholder')}
            onSubmit={() => void send()}
          />
          <Text className="text-sm text-muted-foreground">{t('settings.phone.hint')}</Text>
          {error ? <Text className="text-sm text-pass">{error}</Text> : null}
          <Button onPress={() => void send()} disabled={fetching || !phone}>
            {fetching ? <ActivityIndicator color="#FFFFFF" /> : <Text>{t('settings.phone.send')}</Text>}
          </Button>
        </>
      ) : (
        <>
          <Text className="text-muted-foreground">{t('auth.code.subtitlePhone', { phone: label })}</Text>
          <Input
            value={code}
            onChangeText={(text) => {
              const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
              setCode(digits);
              if (digits.length === CODE_LENGTH) void submit(digits);
            }}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
            autoFocus
            className="text-center text-2xl tracking-[8px]"
            aria-label={t('auth.code.title')}
          />
          {error ? <Text className="text-sm text-pass">{error}</Text> : null}
          <Button onPress={() => void submit(code)} disabled={fetching || code.length !== CODE_LENGTH}>
            {fetching ? <ActivityIndicator color="#FFFFFF" /> : <Text>{t('settings.phone.confirm')}</Text>}
          </Button>
          <View className="items-center">
            <Button variant="ghost" onPress={() => void send()} disabled={fetching || wait > 0}>
              <Text>{wait > 0 ? t('auth.code.resendIn', { seconds: wait }) : t('auth.code.resend')}</Text>
            </Button>
            <Button variant="ghost" onPress={() => setSent(false)}>
              <Text>{t('settings.phone.another')}</Text>
            </Button>
          </View>
        </>
      )}
    </ScrollView>
  );
}
