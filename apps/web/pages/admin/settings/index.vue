<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next';
import type { UpdateAppConfigInput } from '~/graphql/graphql';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { useAdminFormat } from '~/modules/admin/admin-format';
import { raisesMinimum, SEMVER_PATTERN } from '~/modules/admin-config/app-version';
import { useAdminAppConfig, type AppConfig } from '~/modules/admin-config/composables/use-admin-app-config';

/**
 * App config (APP-21..28, ADM-30, `app_config:write`): min / latest version
 * and store URL per platform, maintenance switch with EN / VI messages and an
 * end time. Turning maintenance on or raising a minimum asks first.
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { formatDateTime } = useAdminFormat();
const { config, loading, saving, error, load, save } = useAdminAppConfig();

useHead({ title: () => `${t('pages.admin.config.title')} · ${t('admin.consoleName')}` });

const PLATFORMS = ['Ios', 'Android'] as const;
type Platform = (typeof PLATFORMS)[number];

const form = reactive({
  minVersionIos: '',
  minVersionAndroid: '',
  latestVersionIos: '',
  latestVersionAndroid: '',
  storeUrlIos: '',
  storeUrlAndroid: '',
  maintenanceEnabled: false,
  maintenanceMessageEn: '',
  maintenanceMessageVi: '',
  maintenanceEndsAt: '',
});

/** `<input type="datetime-local">` speaks local time without a zone. */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fill(value: AppConfig) {
  Object.assign(form, {
    minVersionIos: value.minVersionIos ?? '',
    minVersionAndroid: value.minVersionAndroid ?? '',
    latestVersionIos: value.latestVersionIos ?? '',
    latestVersionAndroid: value.latestVersionAndroid ?? '',
    storeUrlIos: value.storeUrlIos ?? '',
    storeUrlAndroid: value.storeUrlAndroid ?? '',
    maintenanceEnabled: value.maintenance.enabled,
    maintenanceMessageEn: value.maintenance.messageEn ?? '',
    maintenanceMessageVi: value.maintenance.messageVi ?? '',
    maintenanceEndsAt: toLocalInput(value.maintenance.endsAt),
  });
}

onMounted(async () => {
  await load();
  if (config.value) fill(config.value);
});

const blank = (value: string) => value.trim() || null;

const versionError = (value: string) => (value.trim() && !SEMVER_PATTERN.test(value.trim()) ? t('admin.config.versionFormat') : null);
const urlError = (value: string) => (value.trim() && !/^https?:\/\/\S+$/i.test(value.trim()) ? t('admin.config.urlFormat') : null);
const latestBelowMin = (platform: Platform) => {
  const min = form[`minVersion${platform}`].trim();
  const latest = form[`latestVersion${platform}`].trim();
  if (!SEMVER_PATTERN.test(min) || !SEMVER_PATTERN.test(latest)) return null;
  return raisesMinimum(latest, min) ? t('admin.config.latestBelowMin') : null;
};

const invalid = computed(() =>
  PLATFORMS.some(
    (p) =>
      versionError(form[`minVersion${p}`]) ||
      versionError(form[`latestVersion${p}`]) ||
      urlError(form[`storeUrl${p}`]) ||
      latestBelowMin(p),
  ),
);

function input(): UpdateAppConfigInput {
  return {
    minVersionIos: blank(form.minVersionIos),
    minVersionAndroid: blank(form.minVersionAndroid),
    latestVersionIos: blank(form.latestVersionIos),
    latestVersionAndroid: blank(form.latestVersionAndroid),
    storeUrlIos: blank(form.storeUrlIos),
    storeUrlAndroid: blank(form.storeUrlAndroid),
    maintenanceEnabled: form.maintenanceEnabled,
    maintenanceMessageEn: blank(form.maintenanceMessageEn),
    maintenanceMessageVi: blank(form.maintenanceMessageVi),
    maintenanceEndsAt: form.maintenanceEndsAt ? new Date(form.maintenanceEndsAt).toISOString() : null,
  };
}

/** What the confirm step spells out (ADM-30); empty when the save needs no confirmation. */
function effects(next: UpdateAppConfigInput): string[] {
  const before = config.value;
  const lines: string[] = [];
  if (next.maintenanceEnabled && !before?.maintenance.enabled) lines.push(t('admin.config.confirm.maintenance'));
  for (const platform of PLATFORMS) {
    const after = next[`minVersion${platform}`] ?? null;
    if (raisesMinimum(before?.[`minVersion${platform}`], after)) {
      lines.push(t('admin.config.confirm.minVersion', { platform: t(`admin.config.platform.${platform}`), version: after }));
    }
  }
  return lines;
}

const pendingEffects = ref<string[] | null>(null);
const confirmOpen = computed({
  get: () => pendingEffects.value !== null,
  set: (value: boolean) => {
    if (!value) pendingEffects.value = null;
  },
});

async function submit() {
  if (invalid.value) return;
  const lines = effects(input());
  if (lines.length) {
    pendingEffects.value = lines;
    return;
  }
  await commit();
}

async function commit() {
  const ok = await save(input());
  pendingEffects.value = null;
  if (ok && config.value) {
    fill(config.value);
    pushAlert(t('admin.config.saved'), { status: 'success' });
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-4xl space-y-4">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h1 class="text-2xl font-bold tracking-tight">{{ $t('pages.admin.config.title') }}</h1>
      <p v-if="config" class="text-sm text-muted-foreground">{{ $t('admin.config.updatedAt', { date: formatDateTime(config.updatedAt) }) }}</p>
    </div>

    <Alert v-if="error" variant="destructive">
      <AlertDescription>{{ errorMessage(error) }}</AlertDescription>
    </Alert>

    <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>

    <form v-else-if="config" class="space-y-4" @submit.prevent="submit">
      <Card v-for="platform in PLATFORMS" :key="platform">
        <CardHeader>
          <CardTitle>{{ $t(`admin.config.platform.${platform}`) }}</CardTitle>
          <CardDescription>{{ $t('admin.config.versionsHint') }}</CardDescription>
        </CardHeader>
        <CardContent class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-2">
            <Label :for="`min-${platform}`">{{ $t('admin.config.minVersion') }}</Label>
            <Input :id="`min-${platform}`" v-model="form[`minVersion${platform}`]" placeholder="1.2.0" inputmode="decimal" />
            <p v-if="versionError(form[`minVersion${platform}`])" class="text-sm text-destructive">
              {{ versionError(form[`minVersion${platform}`]) }}
            </p>
          </div>
          <div class="space-y-2">
            <Label :for="`latest-${platform}`">{{ $t('admin.config.latestVersion') }}</Label>
            <Input :id="`latest-${platform}`" v-model="form[`latestVersion${platform}`]" placeholder="1.3.0" inputmode="decimal" />
            <p v-if="versionError(form[`latestVersion${platform}`]) || latestBelowMin(platform)" class="text-sm text-destructive">
              {{ versionError(form[`latestVersion${platform}`]) ?? latestBelowMin(platform) }}
            </p>
          </div>
          <div class="space-y-2 sm:col-span-2">
            <Label :for="`store-${platform}`">{{ $t('admin.config.storeUrl') }}</Label>
            <Input :id="`store-${platform}`" v-model="form[`storeUrl${platform}`]" type="url" placeholder="https://" />
            <p v-if="urlError(form[`storeUrl${platform}`])" class="text-sm text-destructive">{{ urlError(form[`storeUrl${platform}`]) }}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{{ $t('admin.config.maintenance.title') }}</CardTitle>
          <CardDescription>{{ $t('admin.config.maintenance.hint') }}</CardDescription>
        </CardHeader>
        <CardContent class="space-y-4">
          <label class="flex items-center gap-3 text-sm font-medium">
            <Switch v-model="form.maintenanceEnabled" />
            {{ form.maintenanceEnabled ? $t('admin.config.maintenance.on') : $t('admin.config.maintenance.off') }}
          </label>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-2">
              <Label for="maintenance-en">{{ $t('admin.config.maintenance.messageEn') }}</Label>
              <Textarea id="maintenance-en" v-model="form.maintenanceMessageEn" rows="3" maxlength="1000" />
            </div>
            <div class="space-y-2">
              <Label for="maintenance-vi">{{ $t('admin.config.maintenance.messageVi') }}</Label>
              <Textarea id="maintenance-vi" v-model="form.maintenanceMessageVi" rows="3" maxlength="1000" />
            </div>
          </div>
          <div class="max-w-xs space-y-2">
            <Label for="maintenance-ends">{{ $t('admin.config.maintenance.endsAt') }}</Label>
            <Input id="maintenance-ends" v-model="form.maintenanceEndsAt" type="datetime-local" />
            <p class="text-sm text-muted-foreground">{{ $t('admin.config.maintenance.endsAtHint') }}</p>
          </div>
        </CardContent>
      </Card>

      <div class="flex justify-end gap-2">
        <Button type="button" variant="outline" :disabled="saving" @click="fill(config)">{{ $t('admin.config.reset') }}</Button>
        <Button type="submit" :disabled="saving || invalid">
          <Loader2 v-if="saving" class="size-4 animate-spin" /> {{ $t('admin.config.save') }}
        </Button>
      </div>
    </form>

    <AdminConfirmDialog
      v-model:open="confirmOpen"
      :title="$t('admin.config.confirm.title')"
      :body="pendingEffects?.join(' ') ?? ''"
      :confirm-label="$t('admin.config.confirm.button')"
      destructive
      :busy="saving"
      @confirm="commit"
    />
  </section>
</template>
