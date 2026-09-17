<script setup lang="ts">
import { CheckCircle2 } from 'lucide-vue-next';
import { AnalyticsEvent, track } from '~/modules/analytics/analytics';
import { DevicePlatform, SubmitSupportRequestDocument, SupportCategory } from '~/graphql/graphql';
import { publicQuery } from '~/modules/marketing/public-api';
import { deviceHeaders } from '~/modules/session/device';
import { getAccessToken } from '~/modules/session/session';
import { useSessionStore } from '~/modules/session/session-store';

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 2000;

const { locale } = useI18n();
const session = useSessionStore();

// Same set as the app (APP-15, APP-17); the order puts safety first (APP-20).
const categories = [
  SupportCategory.SAFETY,
  SupportCategory.ACCOUNT,
  SupportCategory.BILLING,
  SupportCategory.BUG,
  SupportCategory.FEEDBACK,
  SupportCategory.OTHER,
] as const;

const email = ref('');
const category = ref<SupportCategory | ''>('');
const message = ref('');
const submitting = ref(false);
const submitted = ref(false);
const errorKey = ref<string | null>(null);
const touched = ref(false);

const signedIn = computed(() => session.status === 'signedIn');

const emailInvalid = computed(() => !signedIn.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()));
const categoryInvalid = computed(() => category.value === '');
const messageInvalid = computed(() => message.value.trim().length < MESSAGE_MIN || message.value.length > MESSAGE_MAX);
const invalid = computed(() => emailInvalid.value || categoryInvalid.value || messageInvalid.value);

const inputClass =
  'border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-[3px] disabled:opacity-50 md:text-sm';

async function submit() {
  touched.value = true;
  errorKey.value = null;
  if (invalid.value || submitting.value) return;

  submitting.value = true;
  try {
    // A signed-in request is linked to the member by the bearer token; signed
    // out, the API needs the email (APP-16, APP-17).
    const token = await getAccessToken();
    const headers: Record<string, string> = { ...deviceHeaders() };
    if (token) headers.Authorization = `Bearer ${token}`;

    await publicQuery(
      SubmitSupportRequestDocument,
      {
        input: {
          category: category.value as SupportCategory,
          message: message.value.trim(),
          email: signedIn.value ? undefined : email.value.trim(),
          locale: locale.value,
          platform: DevicePlatform.WEB,
        },
      },
      headers,
    );
    submitted.value = true;
    track(AnalyticsEvent.SUPPORT_SUBMITTED, { category: category.value });
  } catch (error) {
    const { code, status } = error as { code?: string | null; status?: number | null };
    const limited = status === 429 || code === 'RATE_LIMITED' || code === 'TOO_MANY_REQUESTS';
    errorKey.value = limited ? 'support.form.errors.rateLimited' : 'support.form.errors.generic';
  } finally {
    submitting.value = false;
  }
}

function reset() {
  message.value = '';
  category.value = '';
  touched.value = false;
  submitted.value = false;
}
</script>

<template>
  <div v-if="submitted" class="flex flex-col items-center py-8 text-center" role="status">
    <span class="flex size-14 items-center justify-center rounded-full bg-success/10 text-success">
      <CheckCircle2 class="size-7" />
    </span>
    <h2 class="mt-4 text-lg font-bold text-foreground">{{ $t('support.success.title') }}</h2>
    <p class="mt-1 max-w-sm text-sm text-muted-foreground">
      {{ signedIn ? $t('support.success.bodySignedIn') : $t('support.success.body', { email: email.trim() }) }}
    </p>
    <Button variant="outline" class="mt-6 rounded-full" @click="reset">{{ $t('support.success.another') }}</Button>
  </div>

  <form v-else class="space-y-5" novalidate @submit.prevent="submit">
    <div v-if="!signedIn" class="space-y-2">
      <Label for="support-email">{{ $t('support.form.email') }}</Label>
      <Input
        id="support-email"
        v-model="email"
        type="email"
        autocomplete="email"
        :placeholder="$t('support.form.emailPlaceholder')"
        :aria-invalid="touched && emailInvalid"
      />
      <p v-if="touched && emailInvalid" class="text-sm text-destructive">{{ $t('support.form.errors.email') }}</p>
    </div>

    <div class="space-y-2">
      <Label for="support-category">{{ $t('support.form.category') }}</Label>
      <select id="support-category" v-model="category" :class="inputClass" :aria-invalid="touched && categoryInvalid">
        <option value="" disabled>{{ $t('support.form.categoryPlaceholder') }}</option>
        <option v-for="c in categories" :key="c" :value="c">{{ $t(`support.categories.${c}`) }}</option>
      </select>
      <p v-if="touched && categoryInvalid" class="text-sm text-destructive">{{ $t('support.form.errors.category') }}</p>
      <p v-if="category === 'SAFETY'" class="text-sm text-muted-foreground">{{ $t('support.form.safetyHint') }}</p>
    </div>

    <div class="space-y-2">
      <Label for="support-message">{{ $t('support.form.message') }}</Label>
      <textarea
        id="support-message"
        v-model="message"
        rows="6"
        :maxlength="MESSAGE_MAX"
        :class="inputClass"
        :placeholder="$t('support.form.messagePlaceholder')"
        :aria-invalid="touched && messageInvalid"
      />
      <div class="flex justify-between gap-4 text-sm">
        <p v-if="touched && messageInvalid" class="text-destructive">{{ $t('support.form.errors.message', { min: MESSAGE_MIN }) }}</p>
        <span v-else />
        <span class="text-muted-foreground">{{ message.length }} / {{ MESSAGE_MAX }}</span>
      </div>
    </div>

    <p v-if="errorKey" class="text-sm text-destructive" role="alert">{{ $t(errorKey) }}</p>

    <Button type="submit" class="rounded-full px-8" :disabled="submitting">
      {{ submitting ? $t('support.form.sending') : $t('support.form.submit') }}
    </Button>
  </form>
</template>
