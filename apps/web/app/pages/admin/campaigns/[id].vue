<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { CampaignStatus, Locale } from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import { useAdminCampaign } from '~/features/admin-campaigns/composables/use-admin-campaign';
import { type AdminCampaignRow } from '~/features/admin-campaigns/composables/use-admin-campaigns';
import {
  CAMPAIGN_SEGMENTS,
  STATUS_VARIANT,
  campaignToForm,
  emptyCampaignForm,
  formToInput,
  isEditable,
  type CampaignForm,
} from '~/features/admin-campaigns/campaign-form';
import type { ApiFailure } from '~/core/graphql/graphql-errors';

/**
 * Campaign editor (admin.md ADM-34, notifications.md MKT-7..13). `new` creates a draft.
 * Preview, test send and schedule work on the saved draft, so they save pending edits first.
 * Scheduled campaigns can be cancelled (back to draft); sending / sent ones are read-only.
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const errorMessage = useAdminErrorMessage();
const { formatDateTime } = useAdminFormat();
const campaigns = useAdminCampaign();

const id = computed(() => String(route.params.id));
const isNew = computed(() => id.value === 'new');

const campaign = ref<AdminCampaignRow | null>(null);
const form = ref<CampaignForm>(emptyCampaignForm());
const saved = ref(JSON.stringify(form.value));
const loading = ref(false);
const loadFailure = ref<ApiFailure | null>(null);
const busy = ref(false);
const locale = ref<Locale>(Locale.EN);

const editable = computed(() => isEditable(campaign.value));
const dirty = computed(() => JSON.stringify(form.value) !== saved.value);
const complete = computed(() => {
  const f = form.value;
  return !!(f.name.trim() && f.subjectEn.trim() && f.subjectVi.trim() && f.bodyEn.trim() && f.bodyVi.trim());
});

useHead({
  title: () => campaign.value?.name ?? t('admin.campaigns.title'),
});

function apply(row: AdminCampaignRow) {
  campaign.value = row;
  form.value = campaignToForm(row);
  saved.value = JSON.stringify(form.value);
}

async function load() {
  if (isNew.value) return;
  loading.value = true;
  const result = await campaigns.get(id.value);
  loading.value = false;
  loadFailure.value = result.failure;
  if (result.data) apply(result.data);
}
onMounted(load);

// MKT-8: live audience size for the chosen segment.
const audience = ref<number | null>(null);
watch(
  () => form.value.segment,
  async (segment) => {
    audience.value = null;
    const result = await campaigns.audience(segment);
    if (!result.failure && form.value.segment === segment) audience.value = result.data;
  },
  { immediate: true },
);

function fail(failure: ApiFailure) {
  pushAlert(errorMessage(failure) ?? '', { status: 'error' });
}

/** Creates or updates the draft; the failure (already shown) when the API refused. */
async function save(): Promise<ApiFailure | null> {
  const input = formToInput(form.value);
  busy.value = true;
  const result = await campaigns.save(campaign.value?.id ?? null, input);
  busy.value = false;
  if (result.failure) {
    fail(result.failure);
    return result.failure;
  }
  const row = result.data;
  const created = !campaign.value;
  apply(row);
  if (created) await router.replace(ROUTES.admin.campaignDetail(row.id));
  return null;
}

async function saveClicked() {
  if (!(await save())) pushAlert(t('admin.campaigns.saved'), { status: 'success' });
}

async function ensureSaved(): Promise<string | null> {
  if (!campaign.value || dirty.value) {
    if (await save()) return null;
  }
  return campaign.value?.id ?? null;
}

// Preview (MKT-7): the rendered email for the current locale tab.
const previewHtml = ref<string | null>(null);
const previewSubject = ref('');
const previewOpen = computed({
  get: () => previewHtml.value !== null,
  set: (value: boolean) => {
    if (!value) previewHtml.value = null;
  },
});

async function preview() {
  const campaignId = editable.value ? await ensureSaved() : campaign.value?.id;
  if (!campaignId) return;
  busy.value = true;
  const result = await campaigns.preview(campaignId, locale.value);
  busy.value = false;
  if (result.failure) return fail(result.failure);
  previewSubject.value = result.data.subject;
  previewHtml.value = result.data.html;
}

// Test send (MKT-13): to the signed-in admin's own address.
async function testSend() {
  const campaignId = editable.value ? await ensureSaved() : campaign.value?.id;
  if (!campaignId) return;
  busy.value = true;
  const failure = await campaigns.testSend(campaignId, locale.value);
  busy.value = false;
  if (failure) return fail(failure);
  pushAlert(t('admin.campaigns.testSent'), { status: 'success' });
}

// Schedule (MKT-11): now, or a local date-time up to 30 days ahead.
const scheduleOpen = ref(false);
const sendNow = ref(true);
const scheduleAt = ref('');

async function confirmSchedule() {
  const at = sendNow.value ? new Date() : new Date(scheduleAt.value);
  if (Number.isNaN(at.getTime())) return;
  const campaignId = await ensureSaved();
  if (!campaignId) return;
  busy.value = true;
  const result = await campaigns.schedule(campaignId, at.toISOString());
  busy.value = false;
  scheduleOpen.value = false;
  if (result.failure) return fail(result.failure);
  apply(result.data);
  pushAlert(t('admin.campaigns.scheduled'), { status: 'success' });
}

const cancelOpen = ref(false);
async function confirmCancel() {
  if (!campaign.value) return;
  busy.value = true;
  const result = await campaigns.cancel(campaign.value.id);
  busy.value = false;
  cancelOpen.value = false;
  if (result.failure) return fail(result.failure);
  apply(result.data);
  pushAlert(t('admin.campaigns.cancelled'), { status: 'success' });
}

const LOCALES = [Locale.EN, Locale.VI] as const;
const suffix = (value: Locale) => (value === Locale.EN ? 'En' : 'Vi');
type LocalizedField = 'subject' | 'preview' | 'body' | 'ctaLabel';
const field = (name: LocalizedField, value: Locale) => `${name}${suffix(value)}` as keyof CampaignForm;
</script>

<template>
  <section class="w-full max-w-5xl space-y-4">
    <NuxtLink
      :to="ROUTES.admin.campaigns"
      class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"
    >
      <ArrowLeft class="size-4" />{{ $t('admin.campaigns.title') }}
    </NuxtLink>

    <SharedSpinner v-if="loading" pane />
    <SharedLoadError
      v-else-if="loadFailure"
      :message="errorMessage(loadFailure) ?? undefined"
      @retry="load"
    />

    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <h1 class="text-2xl font-extrabold">{{ campaign?.name ?? $t('admin.campaigns.new') }}</h1>
          <Badge v-if="campaign" v-bind="STATUS_VARIANT[campaign.status]">{{
            $t(`admin.campaigns.status.${campaign.status}`)
          }}</Badge>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            v-if="campaign?.status === CampaignStatus.SCHEDULED"
            variant="outline"
            :disabled="busy"
            @click="cancelOpen = true"
          >
            {{ $t('admin.campaigns.cancel') }}
          </Button>
          <template v-if="editable">
            <Button
              variant="outline"
              :disabled="busy || !complete || (!dirty && !!campaign)"
              @click="saveClicked"
            >
              {{ $t('admin.campaigns.save') }}
            </Button>
            <Button :disabled="busy || !complete" @click="scheduleOpen = true">{{
              $t('admin.campaigns.schedule')
            }}</Button>
          </template>
        </div>
      </div>

      <Card v-if="campaign && !editable">
        <CardContent class="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          <div>
            <p class="text-xs text-muted-foreground">{{ $t('admin.campaigns.columns.scheduledAt') }}</p>
            <p class="font-medium">{{ formatDateTime(campaign.scheduledAt) }}</p>
          </div>
          <div v-for="key in ['recipients', 'queued', 'sent', 'skipped', 'failed'] as const" :key="key">
            <p class="text-xs text-muted-foreground">{{ $t(`admin.campaigns.stats.${key}`) }}</p>
            <p class="text-lg font-semibold tabular-nums">{{ campaign.stats[key] }}</p>
          </div>
          <div>
            <p class="text-xs text-muted-foreground">{{ $t('admin.campaigns.stats.opened') }}</p>
            <p class="text-lg font-semibold tabular-nums">
              {{ campaign.stats.sent ? campaign.stats.opened : '—' }}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <Label for="campaign-name">{{ $t('admin.campaigns.fields.name') }}</Label>
              <Input id="campaign-name" v-model="form.name" maxlength="120" :disabled="!editable" />
            </div>
            <div class="space-y-1.5">
              <Label>{{ $t('admin.campaigns.fields.segment') }}</Label>
              <Select v-model="form.segment" :disabled="!editable">
                <SelectTrigger class="w-full" :aria-label="$t('admin.campaigns.fields.segment')"
                  ><SelectValue
                /></SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="value in CAMPAIGN_SEGMENTS" :key="value" :value="value">{{
                    $t(`admin.campaigns.segments.${value}`)
                  }}</SelectItem>
                </SelectContent>
              </Select>
              <p class="text-xs text-muted-foreground">
                {{ audience === null ? '…' : $t('admin.campaigns.audience', { count: audience }) }}
              </p>
            </div>
          </div>

          <Tabs v-model="locale">
            <TabsList>
              <TabsTrigger v-for="value in LOCALES" :key="value" :value="value">{{
                $t(`admin.campaigns.locales.${value}`)
              }}</TabsTrigger>
            </TabsList>
            <TabsContent v-for="value in LOCALES" :key="value" :value="value" class="space-y-4 pt-2">
              <div class="space-y-1.5">
                <Label :for="`subject-${value}`">{{ $t('admin.campaigns.fields.subject') }}</Label>
                <Input
                  :id="`subject-${value}`"
                  v-model="form[field('subject', value)]"
                  maxlength="150"
                  :disabled="!editable"
                />
              </div>
              <div class="space-y-1.5">
                <Label :for="`preview-${value}`">{{ $t('admin.campaigns.fields.preview') }}</Label>
                <Input
                  :id="`preview-${value}`"
                  v-model="form[field('preview', value)]"
                  maxlength="200"
                  :disabled="!editable"
                />
              </div>
              <div class="space-y-1.5">
                <Label :for="`body-${value}`">{{ $t('admin.campaigns.fields.body') }}</Label>
                <Textarea
                  :id="`body-${value}`"
                  v-model="form[field('body', value)]"
                  rows="10"
                  maxlength="5000"
                  :disabled="!editable"
                />
                <p class="text-xs text-muted-foreground">{{ $t('admin.campaigns.bodyHint') }}</p>
              </div>
              <div class="space-y-1.5">
                <Label :for="`cta-${value}`">{{ $t('admin.campaigns.fields.ctaLabel') }}</Label>
                <Input
                  :id="`cta-${value}`"
                  v-model="form[field('ctaLabel', value)]"
                  maxlength="40"
                  :disabled="!editable"
                />
              </div>
            </TabsContent>
          </Tabs>

          <div class="space-y-1.5">
            <Label for="cta-url">{{ $t('admin.campaigns.fields.ctaUrl') }}</Label>
            <Input
              id="cta-url"
              v-model="form.ctaUrl"
              type="url"
              :placeholder="$t('common.urlPlaceholder')"
              maxlength="500"
              :disabled="!editable"
            />
          </div>

          <div class="flex flex-wrap gap-2 border-t pt-4">
            <Button variant="outline" :disabled="busy || !complete" @click="preview">{{
              $t('admin.campaigns.preview')
            }}</Button>
            <Button variant="outline" :disabled="busy || !complete" @click="testSend">{{
              $t('admin.campaigns.testSend')
            }}</Button>
            <SharedSpinner v-if="busy" class="self-center text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    </template>

    <Dialog v-model:open="previewOpen">
      <DialogContent class="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{{ previewSubject }}</DialogTitle>
          <DialogDescription>{{ $t(`admin.campaigns.locales.${locale}`) }}</DialogDescription>
        </DialogHeader>
        <iframe
          v-if="previewHtml !== null"
          :srcdoc="previewHtml"
          sandbox=""
          class="h-[70vh] w-full rounded-md border bg-white"
          :title="$t('admin.campaigns.preview')"
        />
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="scheduleOpen">
      <DialogContent class="max-w-md">
        <DialogHeader>
          <DialogTitle>{{ $t('admin.campaigns.scheduleTitle') }}</DialogTitle>
          <DialogDescription>
            {{
              $t('admin.campaigns.scheduleIntro', {
                count: audience ?? 0,
                segment: $t(`admin.campaigns.segments.${form.segment}`),
              })
            }}
          </DialogDescription>
        </DialogHeader>
        <div class="space-y-3">
          <label class="flex items-center gap-2 text-sm">
            <input v-model="sendNow" type="radio" :value="true" />{{ $t('admin.campaigns.sendNow') }}
          </label>
          <label class="flex items-center gap-2 text-sm">
            <input v-model="sendNow" type="radio" :value="false" />{{ $t('admin.campaigns.sendLater') }}
          </label>
          <Input
            v-if="!sendNow"
            v-model="scheduleAt"
            type="datetime-local"
            :aria-label="$t('admin.campaigns.sendLater')"
          />
          <p class="text-xs text-muted-foreground">{{ $t('admin.campaigns.scheduleHint') }}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" :disabled="busy" @click="scheduleOpen = false">{{
            $t('admin.actions.cancel')
          }}</Button>
          <Button :disabled="busy || (!sendNow && !scheduleAt)" @click="confirmSchedule">
            <SharedSpinner v-if="busy" />
            {{ $t('admin.campaigns.confirmSchedule') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="cancelOpen">
      <DialogContent class="max-w-md">
        <DialogHeader>
          <DialogTitle>{{ $t('admin.campaigns.cancelTitle') }}</DialogTitle>
          <DialogDescription>{{ $t('admin.campaigns.cancelIntro') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" :disabled="busy" @click="cancelOpen = false">{{
            $t('admin.actions.back')
          }}</Button>
          <Button variant="destructive" :disabled="busy" @click="confirmCancel">{{
            $t('admin.campaigns.cancel')
          }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>
