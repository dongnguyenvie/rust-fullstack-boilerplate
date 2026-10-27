import { OnboardingStep } from '@repo/core';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDialog } from '@/shared/components/confirm-dialog';
import { Text } from '@/shared/ui/text';
import { ageOfPicked, birthdayPickerRange, toCalendarDate } from '../age';
import { OnboardingLayout } from '../components/onboarding-layout';
import { useOnboardingSave } from '../hooks/use-onboarding-save';
import { useOnboardingNav } from '../hooks/use-onboarding-nav';
import { useOnboardingState } from '../hooks/use-onboarding-state';
import { errorMessage } from '@/core/graphql';
import { routes } from '@/core/navigation/routes';
import { formatDate } from '@/shared/utils/format-date';

const RANGE = birthdayPickerRange();

/** PRO-4: pick a date, see the age, confirm "can't be changed later", then `confirmBirthday`. */
export function BirthdayStepScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const dialog = useDialog();
  const { profile } = useOnboardingState();
  const { goNext, goBack } = useOnboardingNav(OnboardingStep.BIRTHDAY);
  const locked = profile.birthday ? new Date(`${profile.birthday}T00:00:00`) : null;
  const [date, setDate] = useState<Date | null>(locked);
  const [error, setError] = useState<string | null>(null);
  const { confirmBirthday, pending } = useOnboardingSave();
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
    const confirmed = await dialog.confirm({
      title: t('onboarding.birthday.confirmTitle', { count: age ?? 0 }),
      body: t('onboarding.birthday.confirmBody', { date: formatted }),
      confirmLabel: t('common.confirm'),
      cancelLabel: t('onboarding.birthday.edit'),
    });
    if (!confirmed) return;
    setError(null);
    const result = await confirmBirthday(toCalendarDate(date));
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
        onPress: () => (locked ? goNext() : void confirm()),
        disabled: !date,
        loading: pending,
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
          <Text className={date ? 'text-lg font-semibold' : 'text-lg text-muted-foreground'}>
            {formatted ?? t('onboarding.birthday.pick')}
          </Text>
        </Pressable>
      )}
      {age !== null ? (
        <View className="items-center">
          <Text className="text-xl font-bold text-primary">
            {t('onboarding.birthday.age', { count: age })}
          </Text>
        </View>
      ) : null}
    </OnboardingLayout>
  );
}
