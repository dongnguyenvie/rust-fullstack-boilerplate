<script setup lang="ts">
import { PROFILE_LIMITS } from '@repo/core';
import { Gender, LookingFor } from '~/graphql';
import type { UpsellEntry } from '~/features/subscriptions/subscriptions-types';
import type { useProfileEditor } from '../composables/use-profile-editor';
import { charCount } from '../profile-form';
import { computed, ref } from 'vue';
import ProfileFieldError from '~/features/profile/components/field-error.vue';
import ProfileInterestPicker from '~/features/profile/components/interest-picker.vue';
import ProfileLifestylePicker from '~/features/profile/components/lifestyle-picker.vue';
import ProfilePromptsEditor from '~/features/profile/components/prompts-editor.vue';
import SubscriptionsUpsellDialog from '~/features/subscriptions/components/upsell-dialog.vue';
import { Input } from '~/shared/ui/input';
import { Label } from '~/shared/ui/label';
import { Switch } from '~/shared/ui/switch';
import { Textarea } from '~/shared/ui/textarea';

/**
 * The profile fields (PRO-3, PRO-5, PRO-30..36, lifestyle PRO-85, prompts PRO-144). Errors show under their
 * field: local checks while typing, API refusals after save.
 */
const props = defineProps<{ editor: ReturnType<typeof useProfileEditor> }>();

const form = computed(() => props.editor.form.value!);
const errors = computed(() => props.editor.errors.value);

const GENDERS = [Gender.WOMAN, Gender.MAN, Gender.NONBINARY] as const;
const LOOKING_FOR = [
  LookingFor.LONG_TERM,
  LookingFor.SHORT_TERM,
  LookingFor.NEW_FRIENDS,
  LookingFor.NOT_SURE,
] as const;

const TEXT_INPUTS = [
  { key: 'jobTitle', max: PROFILE_LIMITS.jobTitleMax },
  { key: 'company', max: PROFILE_LIMITS.companyMax },
  { key: 'school', max: PROFILE_LIMITS.schoolMax },
] as const;

// DIS-89: turning a hide flag on without Plus / Gold opens "get it in the app"; off is always allowed.
const canHide = computed(() => props.editor.profile.value?.canHideAgeDistance ?? false);
const upsellOpen = ref(false);
const upsellEntry = ref<UpsellEntry>('hide_age_distance');
function setHidden(key: 'hideAge' | 'hideDistance', next: boolean) {
  if (next && !canHide.value) {
    upsellEntry.value = 'hide_age_distance';
    upsellOpen.value = true;
  } else form.value[key] = next;
}
// DIS-94: same rule for incognito.
const canIncognito = computed(() => props.editor.profile.value?.canGoIncognito ?? false);
function setIncognito(next: boolean) {
  if (next && !canIncognito.value) {
    upsellEntry.value = 'incognito';
    upsellOpen.value = true;
  } else form.value.incognito = next;
}

function toggleLookingFor(value: LookingFor) {
  form.value.lookingFor = form.value.lookingFor === value ? null : value;
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <section class="flex flex-col gap-2">
      <Label for="profile-first-name">{{ $t('profile.fields.firstName') }}</Label>
      <Input
        id="profile-first-name"
        v-model="form.firstName"
        maxlength="30"
        autocomplete="given-name"
        :aria-invalid="!!errors.firstName"
        aria-describedby="profile-first-name-error"
      />
      <ProfileFieldError id="profile-first-name-error" :failure="errors.firstName" />
    </section>

    <section class="flex flex-col gap-2">
      <div class="flex items-baseline justify-between">
        <Label for="profile-bio">{{ $t('profile.fields.bio') }}</Label>
        <span
          class="text-xs"
          :class="charCount(form.bio) > PROFILE_LIMITS.bioMax ? 'text-destructive' : 'text-muted-foreground'"
          aria-live="polite"
        >
          {{ charCount(form.bio) }} / {{ PROFILE_LIMITS.bioMax }}
        </span>
      </div>
      <Textarea
        id="profile-bio"
        v-model="form.bio"
        rows="4"
        class="max-h-64"
        :placeholder="$t('profile.fields.bioPlaceholder')"
        :aria-invalid="!!errors.bio"
        aria-describedby="profile-bio-error"
      />
      <ProfileFieldError id="profile-bio-error" :failure="errors.bio" />
    </section>

    <section class="flex flex-col gap-2">
      <Label>{{ $t('profile.prompts.title') }}</Label>
      <ProfilePromptsEditor v-model="form.prompts" :errors="errors" />
    </section>

    <section class="flex flex-col gap-2">
      <Label>{{ $t('profile.fields.interests') }}</Label>
      <ProfileInterestPicker v-model="form.interests" />
      <ProfileFieldError :failure="errors.interests" />
    </section>

    <section class="flex flex-col gap-2">
      <Label>{{ $t('profile.fields.lookingFor') }}</Label>
      <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="$t('profile.fields.lookingFor')">
        <button
          v-for="option in LOOKING_FOR"
          :key="option"
          type="button"
          role="radio"
          class="rounded-full border px-3 py-1.5 text-sm transition-colors"
          :class="
            form.lookingFor === option
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border hover:border-primary'
          "
          :aria-checked="form.lookingFor === option"
          @click="toggleLookingFor(option)"
        >
          {{ $t(`profile.lookingFor.${option}`) }}
        </button>
      </div>
    </section>

    <section class="flex flex-col gap-2">
      <Label>{{ $t('profile.lifestyle.title') }}</Label>
      <ProfileLifestylePicker v-model="form.lifestyle" />
    </section>

    <section v-for="field in TEXT_INPUTS" :key="field.key" class="flex flex-col gap-2">
      <Label :for="`profile-${field.key}`">{{ $t(`profile.fields.${field.key}`) }}</Label>
      <Input
        :id="`profile-${field.key}`"
        v-model="form[field.key]"
        :aria-invalid="!!errors[field.key]"
        :aria-describedby="`profile-${field.key}-error`"
      />
      <ProfileFieldError :id="`profile-${field.key}-error`" :failure="errors[field.key]" />
    </section>

    <section class="flex flex-col gap-2">
      <Label for="profile-height">{{ $t('profile.fields.height') }}</Label>
      <div class="flex items-center gap-2">
        <Input
          id="profile-height"
          v-model="form.heightCm"
          type="number"
          inputmode="numeric"
          :min="PROFILE_LIMITS.heightMinCm"
          :max="PROFILE_LIMITS.heightMaxCm"
          class="w-28"
          :aria-invalid="!!errors.heightCm"
          aria-describedby="profile-height-error"
        />
        <span class="text-sm text-muted-foreground">{{ $t('profile.units.cm') }}</span>
      </div>
      <ProfileFieldError id="profile-height-error" :failure="errors.heightCm" />
    </section>

    <section class="flex flex-col gap-2">
      <Label>{{ $t('profile.fields.gender') }}</Label>
      <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="$t('profile.fields.gender')">
        <button
          v-for="option in GENDERS"
          :key="option"
          type="button"
          role="radio"
          class="rounded-full border px-3 py-1.5 text-sm transition-colors"
          :class="
            form.gender === option
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border hover:border-primary'
          "
          :aria-checked="form.gender === option"
          @click="form.gender = option"
        >
          {{ $t(`onboarding.genders.${option}`) }}
        </button>
      </div>
      <label class="mt-1 flex items-center justify-between gap-3 text-sm">
        <span>{{ $t('profile.fields.showGender') }}</span>
        <Switch v-model="form.showGender" />
      </label>
      <label class="flex items-center justify-between gap-3 text-sm">
        <span>
          {{ $t('profile.fields.showRecentlyActive') }}
          <span class="block text-xs text-muted-foreground">{{
            $t('profile.fields.showRecentlyActiveHint')
          }}</span>
        </span>
        <Switch v-model="form.showRecentlyActive" />
      </label>
      <label
        v-for="key in ['hideAge', 'hideDistance'] as const"
        :key="key"
        class="flex items-center justify-between gap-3 text-sm"
      >
        <span>
          {{ $t(`profile.fields.${key}`) }}
          <span class="block text-xs text-muted-foreground">
            {{ $t(!canHide && form[key] ? 'profile.fields.hidePaused' : 'profile.fields.hideHint') }}
          </span>
        </span>
        <Switch :model-value="form[key]" @update:model-value="(next: boolean) => setHidden(key, next)" />
      </label>
      <label class="flex items-center justify-between gap-3 text-sm">
        <span>
          {{ $t('profile.fields.incognito') }}
          <span class="block text-xs text-muted-foreground">
            {{
              $t(
                !canIncognito && form.incognito
                  ? 'profile.fields.hidePaused'
                  : 'profile.fields.incognitoHint',
              )
            }}
          </span>
        </span>
        <Switch :model-value="form.incognito" @update:model-value="setIncognito" />
      </label>
    </section>
    <SubscriptionsUpsellDialog v-model:open="upsellOpen" :entry="upsellEntry" />
  </div>
</template>
