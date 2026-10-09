import { OnboardingStep } from '@repo/core';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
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
} from '@/components/ui/alert-dialog';
import { Text } from '@/components/ui/text';
import {
  ageOfPicked,
  birthdayPickerRange,
  OnboardingLayout,
  toCalendarDate,
  useConfirmBirthday,
  useOnboardingNav,
  useOnboardingState,
} from '@/features/onboarding';
import { errorMessage } from '@/lib/graphql';
import { routes } from '@/lib/routes';
import { formatDate } from '@/lib/format-date';

const RANGE = birthdayPickerRange();

/** PRO-4: pick a date, see the age, confirm "can't be changed later", then `confirmBirthday`. */
export default function BirthdayStep() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { profile } = useOnboardingState();
  const { goNext, goBack } = useOnboardingNav(OnboardingStep.BIRTHDAY);
  const locked = profile.birthday ? new Date(`${profile.birthday}T00:00:00`) : null;
  const [date, setDate] = useState<Date | null>(locked);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { run, fetching } = useConfirmBirthday();
  const age = date ? ageOfPicked(date) : null;
  const formatted = date ? formatDate(date, 'long') : undefined;

  function openAndroidPicker() {
    DateTimePickerAndroid.open({
      value: date ?? RANGE.initial,
      mode: 'date',
      minimumDate: RANGE.minimumDate,
      maximumDate: RANGE.maximumDate,
      onChange: (event, picked) => {
        if (event.type === 'set' && picked) setDate(picked);
      },
    });
  }

  async function confirm() {
    if (!date) return;
    setConfirming(false);
    setError(null);
    const result = await run(toCalendarDate(date));
    if (result.ok) return goNext();
    // P1.2: the API has deleted the account; nothing else is possible.
    if (result.error.code === 'UNDERAGE') return router.replace(routes.underage);
    setError(errorMessage(t, 'onboarding', result.error));
  }

  return (
    <OnboardingLayout
      step={OnboardingStep.BIRTHDAY}
      title={t('onboarding.birthday.title')}
      subtitle={t(locked ? 'onboarding.birthday.locked' : 'onboarding.birthday.subtitle')}
      onBack={goBack}
      error={error}
      action={{
        label: t('common.continue'),
        onPress: () => (locked ? goNext() : setConfirming(true)),
        disabled: !date,
        loading: fetching,
      }}
    >
      {Platform.OS === 'ios' && !locked ? (
        <DateTimePicker
          value={date ?? RANGE.initial}
          mode="date"
          display="spinner"
          locale={i18n.language}
          minimumDate={RANGE.minimumDate}
          maximumDate={RANGE.maximumDate}
          onChange={(_, picked) => picked && setDate(picked)}
        />
      ) : (
        <Pressable
          className="h-[52px] justify-center rounded-md border-[1.5px] border-input bg-card px-4"
          onPress={openAndroidPicker}
          disabled={!!locked}
          aria-label={t('onboarding.birthday.pick')}
        >
          <Text className={date ? 'text-lg font-semibold' : 'text-lg text-muted-foreground'}>{formatted ?? t('onboarding.birthday.pick')}</Text>
        </Pressable>
      )}
      {age !== null ? (
        <View className="items-center">
          <Text className="text-xl font-bold text-primary">{t('onboarding.birthday.age', { count: age })}</Text>
        </View>
      ) : null}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('onboarding.birthday.confirmTitle', { count: age ?? 0 })}</AlertDialogTitle>
            <AlertDialogDescription>{t('onboarding.birthday.confirmBody', { date: formatted })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>{t('onboarding.birthday.edit')}</Text>
            </AlertDialogCancel>
            <AlertDialogAction onPress={confirm}>
              <Text>{t('onboarding.birthday.confirm')}</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </OnboardingLayout>
  );
}
