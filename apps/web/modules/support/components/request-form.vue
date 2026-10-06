<script setup lang="ts">
import { useMounted } from '@vueuse/core';
import { CheckCircle2, ImagePlus, X } from 'lucide-vue-next';
import { AnalyticsEvent, track } from '~/modules/analytics/analytics';
import {
  ConfirmSupportScreenshotDocument,
  CreateSupportScreenshotUploadDocument,
  DevicePlatform,
  FileFeatureType,
  SubmitSupportRequestDocument,
  SupportCategory,
} from '~/graphql/graphql';
import { publicQuery } from '~/modules/marketing/public-api';
import { putWithProgress } from '~/modules/photos/put-with-progress';
import { deviceHeaders } from '~/modules/session/device';
import { getAccessToken } from '~/modules/session/session';
import { useSessionStore } from '~/modules/session/session-store';

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 2000;
// APP-20b: what the API takes for SUPPORT_SCREENSHOT (HEIC is left out: browsers cannot preview it).
const SCREENSHOT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const SCREENSHOT_MAX_BYTES = 5 * 1024 * 1024;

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
const screenshot = ref<File | null>(null);
const screenshotPreview = ref<string | null>(null);
const screenshotInput = ref<HTMLInputElement | null>(null);

// The server never knows the session: render signed out until mounted so hydration matches (WEB-12h).
const mounted = useMounted();
const signedIn = computed(() => mounted.value && session.status === 'signedIn');

const emailInvalid = computed(() => !signedIn.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()));
const categoryInvalid = computed(() => category.value === '');
const messageInvalid = computed(() => message.value.trim().length < MESSAGE_MIN || message.value.length > MESSAGE_MAX);
const invalid = computed(() => emailInvalid.value || categoryInvalid.value || messageInvalid.value);

const inputClass =
  'border-input bg-card text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/20 aria-invalid:border-destructive w-full rounded-[calc(var(--radius)-2px)] border-[1.5px] px-4 py-3 text-base font-medium outline-none focus-visible:ring-4 disabled:opacity-50 md:text-[0.9375rem]';

/** APP-20b: one image from the file input or a paste; replaces the previous one. */
function setScreenshot(file: File | null) {
  if (screenshotPreview.value) URL.revokeObjectURL(screenshotPreview.value);
  screenshot.value = null;
  screenshotPreview.value = null;
  if (!file) return;
  if (!SCREENSHOT_TYPES.includes(file.type)) {
    errorKey.value = 'support.form.errors.screenshotType';
    return;
  }
  if (file.size > SCREENSHOT_MAX_BYTES) {
    errorKey.value = 'support.form.errors.screenshotTooLarge';
    return;
  }
  errorKey.value = null;
  screenshot.value = file;
  screenshotPreview.value = URL.createObjectURL(file);
}

function onScreenshotPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  setScreenshot(input.files?.[0] ?? null);
  input.value = '';
}

function onPaste(event: ClipboardEvent) {
  if (!signedIn.value) return;
  const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
  if (!file) return;
  event.preventDefault();
  setScreenshot(file);
}

onBeforeUnmount(() => setScreenshot(null));

/** Presign, PUT and confirm the screenshot; the id goes on the request. */
async function uploadScreenshot(file: File, headers: Record<string, string>): Promise<string> {
  const created = await publicQuery(
    CreateSupportScreenshotUploadDocument,
    {
      input: {
        filename: file.name || 'screenshot',
        contentType: file.type,
        fileSize: file.size,
        featureType: FileFeatureType.SUPPORT_SCREENSHOT,
      },
    },
    headers,
  );
  const { uploadUrl, file: stored } = created.createSupportScreenshotUpload.data;
  await putWithProgress(uploadUrl, file, file.type, () => undefined);
  await publicQuery(ConfirmSupportScreenshotDocument, { input: { id: stored.id } }, headers);
  return stored.id;
}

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

    const attachmentFileId = signedIn.value && screenshot.value ? await uploadScreenshot(screenshot.value, headers) : undefined;

    await publicQuery(
      SubmitSupportRequestDocument,
      {
        input: {
          category: category.value as SupportCategory,
          message: message.value.trim(),
          email: signedIn.value ? undefined : email.value.trim(),
          locale: locale.value,
          platform: DevicePlatform.WEB,
          attachmentFileId,
        },
      },
      headers,
    );
    submitted.value = true;
    setScreenshot(null);
    track(AnalyticsEvent.SUPPORT_SUBMITTED, { category: category.value });
  } catch (error) {
    const { code, status, message: reason } = error as { code?: string | null; status?: number | null; message?: string };
    const limited = status === 429 || code === 'RATE_LIMITED' || code === 'TOO_MANY_REQUESTS';
    errorKey.value = limited
      ? 'support.form.errors.rateLimited'
      : reason === 'INVALID_ATTACHMENT'
        ? 'support.form.errors.invalidAttachment'
        : 'support.form.errors.generic';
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

  <form v-else class="space-y-5" novalidate @submit.prevent="submit" @paste="onPaste">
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

    <div v-if="signedIn" class="space-y-2">
      <Label for="support-screenshot">{{ $t('support.form.screenshot.label') }}</Label>
      <input
        id="support-screenshot"
        ref="screenshotInput"
        type="file"
        class="sr-only"
        :accept="SCREENSHOT_TYPES.join(',')"
        @change="onScreenshotPicked"
      />
      <div v-if="screenshotPreview" class="relative w-fit">
        <img :src="screenshotPreview" :alt="$t('support.form.screenshot.label')" class="h-40 rounded-lg border object-cover" />
        <button
          type="button"
          class="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-foreground text-background"
          :aria-label="$t('support.form.screenshot.remove')"
          @click="setScreenshot(null)"
        >
          <X class="size-3.5" />
        </button>
      </div>
      <Button v-else type="button" variant="outline" class="rounded-full" @click="screenshotInput?.click()">
        <ImagePlus class="size-4" />
        {{ $t('support.form.screenshot.add') }}
      </Button>
      <p class="text-sm text-muted-foreground">{{ $t('support.form.screenshot.hint') }}</p>
    </div>

    <p v-if="errorKey" class="text-sm text-destructive" role="alert">{{ $t(errorKey) }}</p>

    <Button type="submit" class="rounded-full px-8" :disabled="submitting">
      {{ submitting ? $t('support.form.sending') : $t('support.form.submit') }}
    </Button>
  </form>
</template>
