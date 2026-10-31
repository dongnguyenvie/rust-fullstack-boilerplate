import { LIFESTYLE_FIELD_KEYS, type Lifestyle, PROFILE_LIMITS, LookingFor } from '@repo/core';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { KeyboardView } from '@/shared/components/keyboard-view';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { Text } from '@/shared/ui/text';
import type { UpdateProfileInput } from '@/core/api';
import { useToast } from '@/shared/components/toast';
import { usePhotoGrid } from '@/features/photos';
import { InterestPicker } from '../components/interest-picker';
import { LifestylePicker } from '../components/lifestyle-picker';
import {
  localContactWarning,
  profileErrorMessage,
  type ProfileFieldName as FieldName,
} from '../field-errors';
import { ProfileField } from '../components/profile-field';
import { PromptEditor, type PromptAnswer } from '../components/prompt-editor';
import { SortablePhotoGrid } from '../components/sortable-photo-grid';
import { SpotifyEditor } from '../components/spotify-editor';
import { useMyProfile } from '../hooks/use-my-profile';
import { useUpdateProfile } from '../hooks/use-update-profile';
import { VideoEditor } from '../components/video-editor';
import type { ProfileFields } from '../types';
import { cn } from '@/shared/utils/cn';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { COLORS } from '@/shared/theme/colors';

const LOOKING_FOR: LookingFor[] = [
  LookingFor.LONG_TERM,
  LookingFor.SHORT_TERM,
  LookingFor.NEW_FRIENDS,
  LookingFor.NOT_SURE,
];

type Form = {
  bio: string;
  jobTitle: string;
  company: string;
  school: string;
  height: string;
  interests: string[];
  lookingFor: LookingFor | null;
  lifestyle: Lifestyle;
  prompts: PromptAnswer[];
  showGender: boolean;
  showRecentlyActive: boolean;
  hideAge: boolean;
  hideDistance: boolean;
  incognito: boolean;
};

const TEXT_FIELDS = ['bio', 'jobTitle', 'company', 'school'] as const;

function toForm(profile: ProfileFields): Form {
  return {
    bio: profile.bio ?? '',
    jobTitle: profile.jobTitle ?? '',
    company: profile.company ?? '',
    school: profile.school ?? '',
    height: profile.heightCm ? String(profile.heightCm) : '',
    interests: profile.interests,
    lookingFor: (profile.lookingFor as LookingFor | null) ?? null,
    lifestyle: {
      smoking: profile.smoking ?? null,
      drinking: profile.drinking ?? null,
      workout: profile.workout ?? null,
      pets: profile.pets ?? null,
      diet: profile.diet ?? null,
      zodiac: profile.zodiac ?? null,
      religion: profile.religion ?? null,
    },
    prompts: profile.prompts.map(({ key, answer }) => ({ key, answer })),
    showGender: profile.showGender,
    showRecentlyActive: profile.showRecentlyActive,
    hideAge: profile.hideAge,
    hideDistance: profile.hideDistance,
    incognito: profile.incognito,
  };
}

/** Only what changed (PRO-38a is partial); an emptied field is sent as null to clear it. */
function diff(form: Form, saved: Form): UpdateProfileInput {
  const input: UpdateProfileInput = {};
  for (const key of TEXT_FIELDS) {
    if (form[key].trim() !== saved[key].trim()) input[key] = form[key].trim() || null;
  }
  if (form.height !== saved.height) input.heightCm = form.height ? Number(form.height) : null;
  if (form.interests.join(',') !== saved.interests.join(',')) input.interests = form.interests;
  if (form.lookingFor !== saved.lookingFor) input.lookingFor = form.lookingFor;
  for (const key of LIFESTYLE_FIELD_KEYS) {
    if (form.lifestyle[key] !== saved.lifestyle[key]) Object.assign(input, { [key]: form.lifestyle[key] });
  }
  // PRO-144: the whole ordered list, only when it changed; [] clears it.
  const promptsKey = (list: PromptAnswer[]) => JSON.stringify(list.map((p) => [p.key, p.answer.trim()]));
  if (promptsKey(form.prompts) !== promptsKey(saved.prompts)) {
    input.prompts = form.prompts.map((p) => ({ key: p.key, answer: p.answer.trim() }));
  }
  if (form.showGender !== saved.showGender) input.showGender = form.showGender;
  if (form.showRecentlyActive !== saved.showRecentlyActive)
    input.showRecentlyActive = form.showRecentlyActive;
  if (form.hideAge !== saved.hideAge) input.hideAge = form.hideAge;
  if (form.hideDistance !== saved.hideDistance) input.hideDistance = form.hideDistance;
  if (form.incognito !== saved.incognito) input.incognito = form.incognito;
  return input;
}

function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-3">
      <Text className="text-xl font-extrabold">{title}</Text>
      {children}
    </View>
  );
}

export function ProfileEditScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const { profile, loading, reload } = useMyProfile();
  const grid = usePhotoGrid();
  const { save, pending: saving } = useUpdateProfile();
  const [saved, setSaved] = useState<Form | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const toast = useToast();

  // DIS-89: back from the paywall, pick up `canHideAgeDistance`.
  useFocusEffect(useCallback(() => void reload(), []));

  useEffect(() => {
    if (profile && !form) {
      const initial = toForm(profile);
      setSaved(initial);
      setForm(initial);
    }
  }, [profile]);

  if (loading || !form || !saved) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const changes = diff(form, saved);
  const dirty = Object.keys(changes).length > 0;
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => (f ? { ...f, [key]: value } : f));
    setErrors((e) =>
      key === 'prompts'
        ? Object.fromEntries(
            Object.entries(e).filter(([field]) => field !== 'prompts' && !field.startsWith('prompts.')),
          )
        : { ...e, [key === 'height' ? 'heightCm' : key]: undefined },
    );
    setNotice(null);
  };

  // DIS-85, DIS-89: turning a hide flag on needs Plus / Gold; off is always allowed.
  const canHide = profile?.canHideAgeDistance ?? false;
  const setHidden = (key: 'hideAge' | 'hideDistance', next: boolean) => {
    if (next && !canHide) router.push(routes.paywall('hide_age_distance', 'PLUS'));
    else set(key, next);
  };
  // DIS-90, DIS-94: same rule for incognito.
  const canIncognito = profile?.canGoIncognito ?? false;
  const setIncognito = (next: boolean) => {
    if (next && !canIncognito) router.push(routes.paywall('incognito', 'PLUS'));
    else set('incognito', next);
  };

  async function submit() {
    if (!form || !saved) return;
    setFormError(null);
    setErrors({});
    const height = form.height ? Number(form.height) : null;
    if (
      height !== null &&
      (!Number.isInteger(height) ||
        height < PROFILE_LIMITS.heightMinCm ||
        height > PROFILE_LIMITS.heightMaxCm)
    ) {
      setErrors({
        heightCm: t('profile.fieldErrors.height', {
          min: PROFILE_LIMITS.heightMinCm,
          max: PROFILE_LIMITS.heightMaxCm,
        }),
      });
      return;
    }
    const emptyPrompt = form.prompts.findIndex((p) => p.answer.trim().length === 0);
    if (emptyPrompt >= 0) {
      setErrors({ [`prompts.${emptyPrompt}`]: t('profile.fieldErrors.promptEmpty') });
      return;
    }
    const result = await save(changes);
    if (result.ok) {
      setSaved(form);
      setNotice(t('profile.edit.saved'));
      return;
    }
    const { field, message } = profileErrorMessage(t, result.error);
    if (field) setErrors({ [field]: message });
    else setFormError(message);
  }

  const textField = (key: (typeof TEXT_FIELDS)[number], max: number, extra?: { multiline?: boolean }) => (
    <ProfileField
      label={t(`profile.edit.fields.${key}`)}
      placeholder={t(`profile.edit.placeholders.${key}`)}
      value={form[key]}
      onChangeText={(text) => set(key, text)}
      max={max}
      error={errors[key]}
      warning={localContactWarning(t, form[key])}
      multiline={extra?.multiline}
    />
  );

  return (
    <KeyboardView className="bg-background" keyboardVerticalOffset={100}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="gap-8 p-5 pb-32"
        keyboardShouldPersistTaps="handled"
      >
        <FormSection title={t('profile.edit.photos')}>
          <SortablePhotoGrid grid={grid} />
        </FormSection>

        <FormSection title={t('profile.edit.video.title')}>
          <VideoEditor />
        </FormSection>

        <FormSection title={t('profile.edit.about')}>
          {textField('bio', PROFILE_LIMITS.bioMax, { multiline: true })}
        </FormSection>

        <FormSection title={t('profile.edit.prompts.title')}>
          <PromptEditor
            value={form.prompts}
            onChange={(next) => set('prompts', next)}
            errors={Object.fromEntries(form.prompts.map((_, i) => [i, errors[`prompts.${i}`]]))}
            error={errors.prompts}
          />
        </FormSection>

        <FormSection title={t('profile.edit.interests')}>
          <InterestPicker value={form.interests} onChange={(next) => set('interests', next)} />
          {errors.interests ? <Text className="text-xs text-pass">{errors.interests}</Text> : null}
        </FormSection>

        <FormSection title={t('profile.edit.lookingFor')}>
          <View className="flex-row flex-wrap gap-2">
            {LOOKING_FOR.map((value) => {
              const selected = form.lookingFor === value;
              return (
                <Pressable
                  key={value}
                  className={cn(
                    'rounded-full border px-4 py-2',
                    selected ? 'border-primary bg-accent' : 'border-input',
                  )}
                  onPress={() => set('lookingFor', selected ? null : value)}
                  role="radio"
                  aria-checked={selected}
                >
                  <Text className={cn(selected && 'font-semibold text-primary')}>
                    {t(`profileCard.lookingFor.${value}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </FormSection>

        <FormSection title={t('profile.lifestyle.title')}>
          <LifestylePicker value={form.lifestyle} onChange={(next) => set('lifestyle', next)} />
        </FormSection>

        <FormSection title={t('profile.edit.spotify.title')}>
          <SpotifyEditor onMessage={toast.show} />
        </FormSection>

        <FormSection title={t('profile.edit.basics')}>
          {textField('jobTitle', PROFILE_LIMITS.jobTitleMax)}
          {textField('company', PROFILE_LIMITS.companyMax)}
          {textField('school', PROFILE_LIMITS.schoolMax)}
          <ProfileField
            label={t('profile.edit.fields.height')}
            placeholder={t('profile.edit.placeholders.height', {
              min: PROFILE_LIMITS.heightMinCm,
              max: PROFILE_LIMITS.heightMaxCm,
            })}
            value={form.height}
            onChangeText={(text) => set('height', text.replace(/[^0-9]/g, '').slice(0, 3))}
            keyboardType="number-pad"
            error={errors.heightCm}
          />
          <View className="flex-row items-center justify-between gap-4">
            <View className="flex-1">
              <Text>{t('profile.edit.showGender')}</Text>
              <Text className="text-xs text-muted-foreground">{t('profile.edit.showGenderHint')}</Text>
            </View>
            <Switch
              checked={form.showGender}
              onCheckedChange={(next) => set('showGender', next)}
              aria-label={t('profile.edit.showGender')}
            />
          </View>
          <View className="flex-row items-center justify-between gap-4">
            <View className="flex-1">
              <Text>{t('profile.edit.showRecentlyActive')}</Text>
              <Text className="text-xs text-muted-foreground">
                {t('profile.edit.showRecentlyActiveHint')}
              </Text>
            </View>
            <Switch
              checked={form.showRecentlyActive}
              onCheckedChange={(next) => set('showRecentlyActive', next)}
              aria-label={t('profile.edit.showRecentlyActive')}
            />
          </View>
          {(['hideAge', 'hideDistance'] as const).map((key) => (
            <View key={key} className="flex-row items-center justify-between gap-4">
              <View className="flex-1">
                <Text>{t(`profile.edit.${key}`)}</Text>
                <Text className="text-xs text-muted-foreground">
                  {!canHide && form[key] ? t('profile.edit.hidePaused') : t('profile.edit.hideHint')}
                </Text>
              </View>
              <Switch
                checked={form[key]}
                onCheckedChange={(next) => setHidden(key, next)}
                aria-label={t(`profile.edit.${key}`)}
              />
            </View>
          ))}
          <View className="flex-row items-center justify-between gap-4">
            <View className="flex-1">
              <Text>{t('profile.edit.incognito')}</Text>
              <Text className="text-xs text-muted-foreground">
                {!canIncognito && form.incognito
                  ? t('profile.edit.hidePaused')
                  : t('profile.edit.incognitoHint')}
              </Text>
            </View>
            <Switch
              checked={form.incognito}
              onCheckedChange={setIncognito}
              aria-label={t('profile.edit.incognito')}
            />
          </View>
        </FormSection>
      </ScrollView>
      <View className="absolute inset-x-0 bottom-0 gap-2 border-t border-border bg-background px-5 pb-8 pt-3">
        {formError ? <Text className="text-center text-sm text-pass">{formError}</Text> : null}
        {notice && !dirty ? <Text className="text-center text-sm text-like">{notice}</Text> : null}
        <Button variant="primary" onPress={() => void submit()} disabled={!dirty || saving}>
          {saving ? <ActivityIndicator color={COLORS.white} /> : <Text>{t('common.save')}</Text>}
        </Button>
      </View>
    </KeyboardView>
  );
}
