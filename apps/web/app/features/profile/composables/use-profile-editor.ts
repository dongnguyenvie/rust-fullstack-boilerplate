import { ErrorCode, findContactInfo, PROFILE_LIMITS, PROMPT_LIMITS } from '@repo/core';
import { me as fetchMe, updateOnboarding } from '~/core/api/__generated__/member/users/users';
import { myProfile, updateProfile } from '~/core/api/__generated__/member/profiles/profiles';
import { apiFailure, errorFailure, WebErrorCode, type ApiFailure } from '~/core/api/api-errors';
import {
  normalizeProfile,
  type MyProfileData,
  type ProfileMe,
  charCount,
  isValidFirstName,
  PROFILE_TEXT_FIELDS,
  toForm,
  toProfileInput,
  type ProfileErrorKey,
  type ProfileFieldKey,
  type ProfileForm,
} from '../profile-form';
import { computed, ref, watch } from 'vue';

/** API error codes that belong to one field; anything else is a form-level failure. */
function fieldOf(failure: ApiFailure): ProfileErrorKey | null {
  const field = failure.extras.field;
  if (
    (failure.code === ErrorCode.TEXT_CONTACT_INFO || failure.code === ErrorCode.INVALID_PROFILE_FIELD) &&
    typeof field === 'string'
  ) {
    return field as ProfileErrorKey;
  }
  if (failure.code === ErrorCode.INVALID_PROMPT) return 'prompts';
  if (failure.code === ErrorCode.INVALID_INTEREST) return 'interests';
  if (failure.code === ErrorCode.INVALID_FIRST_NAME) return 'firstName';
  return null;
}

/**
 * The profile editor (PRO-30..38a): loads `me` + `myProfile`, checks what it
 * can locally (lengths, height, first name, contact info while typing; the API
 * stays authoritative) and saves with `updateProfile`, plus `updateOnboarding`
 * when the first name or gender changed. API refusals land on their field.
 */
export function useProfileEditor() {
  const me = ref<ProfileMe | null>(null);
  const profile = ref<MyProfileData | null>(null);
  const form = ref<ProfileForm | null>(null);
  const saved = ref<string>('');
  /** Field-level failures, API or local (with extras such as `rule` or `max`), keyed by field. */
  const serverErrors = ref<Partial<Record<ProfileErrorKey, ApiFailure>>>({});
  /** A refusal that belongs to no field. */
  const failure = ref<ApiFailure | null>(null);
  const loadFailure = ref<ApiFailure | null>(null);

  const loading = ref(false);
  const saving = ref(false);
  const dirty = computed(() => !!form.value && JSON.stringify(form.value) !== saved.value);

  function reset(nextMe: ProfileMe, nextProfile: MyProfileData) {
    me.value = nextMe;
    profile.value = nextProfile;
    form.value = toForm(nextMe, nextProfile);
    saved.value = JSON.stringify(form.value);
  }

  async function refresh(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    loading.value = true;
    try {
      const [account, mine] = await Promise.all([fetchMe(), myProfile()]);
      reset(account.me, normalizeProfile(mine.profile));
      serverErrors.value = {};
      return null;
    } catch (error) {
      loadFailure.value = errorFailure(error);
      return loadFailure.value;
    } finally {
      loading.value = false;
    }
  }

  /** Local checks, shown while typing; a server error on a field wins until that field changes. */
  const localErrors = computed(() => {
    const errors: Partial<Record<ProfileErrorKey, ApiFailure>> = {};
    const f = form.value;
    if (!f) return errors;
    if (!isValidFirstName(f.firstName)) errors.firstName = apiFailure(ErrorCode.INVALID_FIRST_NAME);
    else {
      const rule = findContactInfo(f.firstName);
      if (rule) errors.firstName = apiFailure(ErrorCode.TEXT_CONTACT_INFO, { rule });
    }
    for (const { key, max } of PROFILE_TEXT_FIELDS) {
      if (charCount(f[key]) > max) errors[key] = apiFailure(WebErrorCode.TOO_LONG, { max });
      else {
        const rule = findContactInfo(f[key]);
        if (rule) errors[key] = apiFailure(ErrorCode.TEXT_CONTACT_INFO, { rule });
      }
    }
    const height = f.heightCm.trim();
    if (height) {
      const cm = Number(height);
      if (!Number.isInteger(cm) || cm < PROFILE_LIMITS.heightMinCm || cm > PROFILE_LIMITS.heightMaxCm) {
        errors.heightCm = apiFailure(WebErrorCode.INVALID_HEIGHT);
      }
    }
    if (f.interests.length > PROFILE_LIMITS.interestsMax)
      errors.interests = apiFailure(ErrorCode.INVALID_INTEREST);
    // PRO-141: 1–150 characters, text rules apply.
    if (f.prompts.length > PROMPT_LIMITS.answersMax) errors.prompts = apiFailure(ErrorCode.INVALID_PROMPT);
    f.prompts.forEach((prompt, i) => {
      const key = `prompts.${i}` as const;
      if (charCount(prompt.answer) === 0) errors[key] = apiFailure(WebErrorCode.PROMPT_EMPTY);
      else if (charCount(prompt.answer) > PROMPT_LIMITS.answerMax)
        errors[key] = apiFailure(WebErrorCode.TOO_LONG, { max: PROMPT_LIMITS.answerMax });
      else {
        const rule = findContactInfo(prompt.answer);
        if (rule) errors[key] = apiFailure(ErrorCode.TEXT_CONTACT_INFO, { rule });
      }
    });
    return errors;
  });

  const errors = computed(() => ({ ...localErrors.value, ...serverErrors.value }));
  const canSave = computed(() => dirty.value && !saving.value && Object.keys(localErrors.value).length === 0);

  /** Drops a server error once the member edits that field (a prompt error: that row, or any reorder). */
  watch(
    () => form.value && (JSON.parse(JSON.stringify(form.value)) as ProfileForm),
    (next, previous) => {
      if (!next || !previous) return;
      for (const key of Object.keys(serverErrors.value) as ProfileErrorKey[]) {
        const field = (key.startsWith('prompts.') ? 'prompts' : key) as ProfileFieldKey;
        if (JSON.stringify(next[field]) !== JSON.stringify(previous[field])) delete serverErrors.value[key];
      }
    },
  );

  function fail(error: unknown): ApiFailure {
    const refusal = errorFailure(error);
    const field = fieldOf(refusal);
    if (field) serverErrors.value = { ...serverErrors.value, [field]: refusal };
    else failure.value = refusal;
    return refusal;
  }

  async function save(): Promise<ApiFailure | null> {
    const f = form.value;
    // The Save button is disabled in this state; nothing to send.
    if (!f || !me.value || !profile.value || !canSave.value) return apiFailure(WebErrorCode.UNKNOWN);
    failure.value = null;
    serverErrors.value = {};

    const basics: { firstName?: string; gender?: NonNullable<ProfileForm['gender']> } = {};
    if (f.firstName.trim() !== (me.value.firstName ?? '')) basics.firstName = f.firstName.trim();
    if (f.gender && f.gender !== me.value.gender) basics.gender = f.gender;

    // Profile fields first: nothing is stored when one fails (PRO-38a), so a
    // refusal there leaves the name untouched as well.
    saving.value = true;
    try {
      let nextProfile: MyProfileData;
      try {
        nextProfile = normalizeProfile((await updateProfile(toProfileInput(f, profile.value))).profile);
      } catch (error) {
        return fail(error);
      }
      let nextMe = me.value;
      if (Object.keys(basics).length) {
        try {
          nextMe = (await updateOnboarding(basics)).me;
        } catch (error) {
          profile.value = nextProfile;
          return fail(error);
        }
      }
      reset(nextMe, nextProfile);
      return null;
    } finally {
      saving.value = false;
    }
  }

  function discard() {
    if (me.value && profile.value) reset(me.value, profile.value);
    serverErrors.value = {};
    failure.value = null;
  }

  return {
    me,
    profile,
    form,
    errors,
    failure,
    loadFailure,
    loading,
    saving,
    dirty,
    canSave,
    refresh,
    save,
    discard,
  };
}
