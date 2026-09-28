<script setup lang="ts">
import { Loader2, Pencil } from 'lucide-vue-next';
import { LegalDocumentType, LegalLocale } from '~/graphql/graphql';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { useAdminFormat } from '~/modules/admin/admin-format';
import {
  LEGAL_LOCALES,
  LEGAL_TYPES,
  RECONSENT_TYPES,
  useLegalDocuments,
} from '~/modules/admin-config/composables/use-legal-documents';

/**
 * Legal documents (APP-8..11, ADM-31, `app_config:write`): the current
 * version per type and locale, and a Markdown editor with preview that
 * publishes a new version. Rows are never edited; publishing inserts one.
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { formatDate } = useAdminFormat();
const { loading, publishing, error, load, current, publish } = useLegalDocuments();

useHead({ title: () => `${t('pages.admin.legal.title')} · ${t('admin.consoleName')}` });
onMounted(load);

/** Same shape the API accepts (APP-8a). */
const VERSION_PATTERN = /^[A-Za-z0-9._-]{1,32}$/;

const today = () => new Date().toISOString().slice(0, 10);

const draft = reactive({ type: LegalDocumentType.TERMS as LegalDocumentType, locale: LegalLocale.EN as LegalLocale, version: today(), content: '' });

const versionInvalid = computed(() => !VERSION_PATTERN.test(draft.version.trim()));
const canPublish = computed(() => !versionInvalid.value && draft.content.trim().length > 0 && !publishing.value);
const triggersReconsent = computed(() => RECONSENT_TYPES.includes(draft.type));
const existing = computed(() => current(draft.type, draft.locale));
/** Both languages go out under one version (APP-8): suggest the other locale's newest. */
const otherLocaleVersion = computed(() => current(draft.type, draft.locale === LegalLocale.EN ? LegalLocale.VI : LegalLocale.EN)?.version);

function edit(type: LegalDocumentType, locale: LegalLocale) {
  draft.type = type;
  draft.locale = locale;
  draft.content = current(type, locale)?.content ?? '';
  document.getElementById('legal-editor')?.scrollIntoView({ behavior: 'smooth' });
}

function startFromCurrent() {
  draft.content = existing.value?.content ?? '';
}

const confirmOpen = ref(false);

async function runPublish() {
  const ok = await publish({ type: draft.type, locale: draft.locale, version: draft.version.trim(), content: draft.content });
  confirmOpen.value = false;
  if (ok) {
    pushAlert(t('admin.legal.published', { type: t(`admin.legal.type.${draft.type}`), version: draft.version.trim() }), { status: 'success' });
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-5xl space-y-4">
    <h1 class="text-2xl font-bold tracking-tight">{{ $t('pages.admin.legal.title') }}</h1>

    <Alert v-if="error" variant="destructive">
      <AlertDescription>{{ errorMessage(error) }}</AlertDescription>
    </Alert>

    <Card class="py-0">
      <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.legal.columns.document') }}</TableHead>
            <TableHead v-for="locale in LEGAL_LOCALES" :key="locale">{{ $t(`admin.legal.locale.${locale}`) }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="type in LEGAL_TYPES" :key="type">
            <TableCell class="font-medium">{{ $t(`admin.legal.type.${type}`) }}</TableCell>
            <TableCell v-for="locale in LEGAL_LOCALES" :key="locale">
              <div class="flex items-center justify-between gap-2">
                <div v-if="current(type, locale)">
                  <div class="font-mono">{{ current(type, locale)!.version }}</div>
                  <div class="text-xs text-muted-foreground">{{ formatDate(current(type, locale)!.publishedAt) }}</div>
                </div>
                <span v-else class="text-muted-foreground">{{ $t('admin.legal.notPublished') }}</span>
                <Button variant="ghost" size="icon" :aria-label="$t('admin.legal.edit')" @click="edit(type, locale)">
                  <Pencil class="size-4" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>

    <Card id="legal-editor">
      <CardHeader>
        <CardTitle>{{ $t('admin.legal.newVersion') }}</CardTitle>
        <CardDescription>{{ $t('admin.legal.newVersionHint') }}</CardDescription>
      </CardHeader>
      <CardContent class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-3">
          <div class="space-y-2">
            <Label>{{ $t('admin.legal.columns.document') }}</Label>
            <Select v-model="draft.type">
              <SelectTrigger class="w-full" :aria-label="$t('admin.legal.columns.document')"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem v-for="type in LEGAL_TYPES" :key="type" :value="type">{{ $t(`admin.legal.type.${type}`) }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="space-y-2">
            <Label>{{ $t('admin.legal.language') }}</Label>
            <Select v-model="draft.locale">
              <SelectTrigger class="w-full" :aria-label="$t('admin.legal.language')"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem v-for="locale in LEGAL_LOCALES" :key="locale" :value="locale">{{ $t(`admin.legal.locale.${locale}`) }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="space-y-2">
            <Label for="legal-version">{{ $t('admin.legal.version') }}</Label>
            <Input id="legal-version" v-model="draft.version" class="font-mono" maxlength="32" />
            <p v-if="versionInvalid" class="text-sm text-destructive">{{ $t('admin.legal.versionFormat') }}</p>
            <p v-else-if="otherLocaleVersion && otherLocaleVersion !== draft.version.trim()" class="text-sm text-muted-foreground">
              {{ $t('admin.legal.otherLocaleVersion', { version: otherLocaleVersion }) }}
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span v-if="existing">{{ $t('admin.legal.currentIs', { version: existing.version, date: formatDate(existing.publishedAt) }) }}</span>
          <span v-else>{{ $t('admin.legal.notPublished') }}</span>
          <Button v-if="existing" variant="outline" size="sm" @click="startFromCurrent">{{ $t('admin.legal.startFromCurrent') }}</Button>
        </div>

        <AdminConfigMarkdownEditor id="legal-content" v-model="draft.content" />

        <Alert v-if="triggersReconsent">
          <AlertDescription>{{ $t('admin.legal.reconsentWarning') }}</AlertDescription>
        </Alert>

        <div class="flex justify-end">
          <Button :disabled="!canPublish" @click="confirmOpen = true">{{ $t('admin.legal.publish') }}</Button>
        </div>
      </CardContent>
    </Card>

    <AdminConfirmDialog
      v-model:open="confirmOpen"
      :title="$t('admin.legal.confirm.title')"
      :body="
        $t('admin.legal.confirm.body', {
          type: $t(`admin.legal.type.${draft.type}`),
          locale: $t(`admin.legal.locale.${draft.locale}`),
          version: draft.version.trim(),
        }) + (triggersReconsent ? ` ${$t('admin.legal.reconsentWarning')}` : '')
      "
      :confirm-label="$t('admin.legal.publish')"
      :destructive="triggersReconsent"
      :busy="publishing"
      @confirm="runPublish"
    />
  </section>
</template>
