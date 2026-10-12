import { useMutation, useQuery } from 'villus';
import { findContactInfo, PROFILE_LIMITS, PROMPT_LIMITS } from '@repo/core';
import {
  ProfileEditorDocument,
  UpdateProfileBasicsDocument,
  UpdateProfileDocument,
  type MyProfileFieldsFragment,
  type ProfileMeFragment,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/modules/graphql/graphql-errors';
import {
  charCount,
  isValidFirstName,
  PROFILE_TEXT_FIELDS,
  toForm,
  toProfileInput,
  type ProfileErrorKey,
  type ProfileFieldKey,
  type ProfileForm,
} from '../profile-form';

/** A field-level problem: an API or local code plus its extras (e.g. `rule`). */
export interface FieldError {
  code: string;
  params?: Record<string, unknown>;
}

/** API error codes that belong to one field; anything else is a form-level error. */
function fieldOf(failure: ApiFailure): ProfileErrorKey | null {
  const field = failure.extras.field;
  if ((failure.code === 'TEXT_CONTACT_INFO' || failure.code === 'INVALID_PROFILE_FIELD') && typeof field === 'string') {
    return field as ProfileErrorKey;
  }
  if (failure.code === 'INVALID_PROMPT') return 'prompts';
  if (failure.code === 'INVALID_INTEREST') return 'interests';
  if (failure.code === 'INVALID_FIRST_NAME') return 'firstName';
  return null;
}

/**
 * The profile editor (PRO-30..38a): loads `me` + `myProfile`, checks what it
 * can locally (lengths, height, first name, contact info while typing; the API
 * stays authoritative) and saves with `updateProfile`, plus `updateOnboarding`
 * when the first name or gender changed. API refusals land on their field.
 */
export function useProfileEditor() {
  const me = ref<ProfileMeFragment | null>(null);
  const profile = ref<MyProfileFieldsFragment | null>(null);
  const form = ref<ProfileForm | null>(null);
  const saved = ref<string>('');
  const serverErrors = ref<Partial<Record<ProfileErrorKey, FieldError>>>({});
  const formError = ref<string | null>(null);
  const loadFailed = ref(false);

  const query = useQuery({ query: ProfileEditorDocument, fetchOnMount: false });
  const updateProfile = useMutation(UpdateProfileDocument);
  const updateBasics = useMutation(UpdateProfileBasicsDocument);

  const saving = computed(() => updateProfile.isFetching.value || updateBasics.isFetching.value);
  const dirty = computed(() => !!form.value && JSON.stringify(form.value) !== saved.value);

  function reset(nextMe: ProfileMeFragment, nextProfile: MyProfileFieldsFragment) {
    me.value = nextMe;
    profile.value = nextProfile;
    form.value = toForm(nextMe, nextProfile);
    saved.value = JSON.stringify(form.value);
  }

  async function load(): Promise<boolean> {
    loadFailed.value = false;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailed.value = true;
      return false;
    }
    reset(data.me.me, data.myProfile.profile);
    serverErrors.value = {};
    return true;
  }

  /** Local checks, shown while typing; a server error on a field wins until that field changes. */
  const localErrors = computed(() => {
    const errors: Partial<Record<ProfileErrorKey, FieldError>> = {};
    const f = form.value;
    if (!f) return errors;
    if (!isValidFirstName(f.firstName)) errors.firstName = { code: 'INVALID_FIRST_NAME' };
    else {
      const rule = findContactInfo(f.firstName);
      if (rule) errors.firstName = { code: 'TEXT_CONTACT_INFO', params: { rule } };
    }
    for (const { key, max } of PROFILE_TEXT_FIELDS) {
      if (charCount(f[key]) > max) errors[key] = { code: 'TOO_LONG', params: { max } };
      else {
        const rule = findContactInfo(f[key]);
        if (rule) errors[key] = { code: 'TEXT_CONTACT_INFO', params: { rule } };
      }
    }
    const height = f.heightCm.trim();
    if (height) {
      const cm = Number(height);
      if (!Number.isInteger(cm) || cm < PROFILE_LIMITS.heightMinCm || cm > PROFILE_LIMITS.heightMaxCm) {
        errors.heightCm = { code: 'INVALID_HEIGHT' };
      }
    }
    if (f.interests.length > PROFILE_LIMITS.interestsMax) errors.interests = { code: 'INVALID_INTEREST' };
    // PRO-141: 1–150 characters, text rules apply.
    if (f.prompts.length > PROMPT_LIMITS.answersMax) errors.prompts = { code: 'INVALID_PROMPT' };
    f.prompts.forEach((prompt, i) => {
      const key = `prompts.${i}` as const;
      if (charCount(prompt.answer) === 0) errors[key] = { code: 'PROMPT_EMPTY' };
      else if (charCount(prompt.answer) > PROMPT_LIMITS.answerMax) errors[key] = { code: 'TOO_LONG', params: { max: PROMPT_LIMITS.answerMax } };
      else {
        const rule = findContactInfo(prompt.answer);
        if (rule) errors[key] = { code: 'TEXT_CONTACT_INFO', params: { rule } };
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

  function fail(error: Parameters<typeof operationFailure>[0]) {
    const failure = operationFailure(error);
    const field = fieldOf(failure);
    if (field) serverErrors.value = { ...serverErrors.value, [field]: { code: failure.code, params: failure.extras } };
    else formError.value = failure.code;
  }

  async function save(): Promise<boolean> {
    const f = form.value;
    if (!f || !me.value || !profile.value || !canSave.value) return false;
    formError.value = null;
    serverErrors.value = {};

    const basics: { firstName?: string; gender?: NonNullable<ProfileForm['gender']> } = {};
    if (f.firstName.trim() !== (me.value.firstName ?? '')) basics.firstName = f.firstName.trim();
    if (f.gender && f.gender !== me.value.gender) basics.gender = f.gender;

    // Profile fields first: nothing is stored when one fails (PRO-38a), so a
    // refusal there leaves the name untouched as well.
    const result = await updateProfile.execute({ input: toProfileInput(f, profile.value) });
    if (result.error || !result.data) {
      fail(result.error!);
      return false;
    }
    let nextMe = me.value;
    if (Object.keys(basics).length) {
      const basicsResult = await updateBasics.execute({ input: basics });
      if (basicsResult.error || !basicsResult.data) {
        profile.value = result.data.updateProfile.profile;
        fail(basicsResult.error!);
        return false;
      }
      nextMe = basicsResult.data.updateOnboarding.me;
    }
    reset(nextMe, result.data.updateProfile.profile);
    return true;
  }

  function discard() {
    if (me.value && profile.value) reset(me.value, profile.value);
    serverErrors.value = {};
    formError.value = null;
  }

  return { me, profile, form, errors, formError, loadFailed, loading: query.isFetching, saving, dirty, canSave, load, save, discard };
}
