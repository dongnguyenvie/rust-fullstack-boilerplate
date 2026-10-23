<script setup lang="ts">
import { PermissionKey } from '@repo/core';
import { Ban, Plus, Trash2 } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import { SANCTION_REASONS, SANCTION_RULES } from '~/features/admin/admin-moderation';
import { useAdminPermissions } from '~/features/admin/composables/use-admin-permissions';
import { useBanList, type BanEntryRow } from '~/features/admin-ban-list/composables/use-ban-list';
import { BAN_ENTRY_KINDS, emptyBanEntryForm } from '~/features/admin-ban-list/ban-entry-form';

/**
 * Ban list (admin.md Screens, moderation.md MOD-21..23, `ban_list:read`): hash prefix, type,
 * reason, acting admin and date, newest first. Add by raw value and remove with a note need
 * `ban_list:write`; the raw value is hashed by the API and never shown again.
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { formatDateTime, formatEnum } = useAdminFormat();
const { can } = useAdminPermissions();
const canWrite = computed(() => can(PermissionKey.BAN_LIST_WRITE));

useHead({ title: () => t('admin.banList.title') });

const { rows, loading, busy, saving, failure, pages, refresh, goTo, add, remove } = useBanList();
onMounted(refresh);

const form = reactive(emptyBanEntryForm());
const addOpen = ref(false);
const addValid = computed(
  () =>
    form.value.trim().length >= 3 && form.reason !== '' && form.note.trim().length >= SANCTION_RULES.noteMin,
);

function openAdd() {
  Object.assign(form, emptyBanEntryForm());
  failure.value = null;
  addOpen.value = true;
}

async function submitAdd() {
  if (!addValid.value) return;
  if (!(await add(form))) {
    Object.assign(form, emptyBanEntryForm());
    addOpen.value = false;
    pushAlert(t('admin.banList.added'), { status: 'success' });
  }
}

const removing = ref<BanEntryRow | null>(null);
const removeNote = ref('');
const removeOpen = computed({
  get: () => removing.value !== null,
  set: (value: boolean) => {
    if (!value) removing.value = null;
  },
});
const removeValid = computed(() => removeNote.value.trim().length >= SANCTION_RULES.noteMin);

function openRemove(row: BanEntryRow) {
  removeNote.value = '';
  failure.value = null;
  removing.value = row;
}

async function submitRemove() {
  if (!removing.value || !removeValid.value) return;
  if (!(await remove(removing.value, removeNote.value))) {
    removing.value = null;
    pushAlert(t('admin.banList.removed'), { status: 'success' });
  }
}
</script>

<template>
  <section class="w-full space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold">{{ $t('admin.banList.title') }}</h1>
      <Button v-if="canWrite" @click="openAdd"><Plus class="size-4" />{{ $t('admin.banList.add') }}</Button>
    </div>

    <SharedFormError
      v-if="failure && rows.length && !addOpen && !removeOpen"
      :message="errorMessage(failure)"
    />

    <SharedSpinner v-if="loading" pane />
    <SharedLoadError
      v-else-if="failure && !rows.length"
      :message="errorMessage(failure) ?? undefined"
      @retry="refresh"
    />
    <SharedEmptyState
      v-else-if="!rows.length"
      :icon="Ban"
      :title="$t('admin.banList.emptyTitle')"
      :description="$t('admin.banList.emptyBody')"
    />

    <Card v-else class="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.banList.columns.kind') }}</TableHead>
            <TableHead>{{ $t('admin.banList.columns.hash') }}</TableHead>
            <TableHead>{{ $t('admin.banList.columns.reason') }}</TableHead>
            <TableHead>{{ $t('admin.banList.columns.member') }}</TableHead>
            <TableHead>{{ $t('admin.banList.columns.createdBy') }}</TableHead>
            <TableHead>{{ $t('admin.banList.columns.createdAt') }}</TableHead>
            <TableHead v-if="canWrite" class="w-12"
              ><span class="sr-only">{{ $t('admin.banList.remove') }}</span></TableHead
            >
          </TableRow>
        </TableHeader>
        <TableBody :class="{ 'opacity-60': busy }">
          <TableRow v-for="row in rows" :key="row.id">
            <TableCell>{{ formatEnum('admin.banList.kinds', row.kind) }}</TableCell>
            <TableCell class="font-mono text-muted-foreground">{{ row.hashPrefix }}…</TableCell>
            <TableCell>{{ formatEnum('admin.reasons', row.reason) }}</TableCell>
            <TableCell>
              <NuxtLink
                v-if="row.userId"
                :to="ROUTES.admin.userDetail(row.userId)"
                class="font-mono text-xs underline underline-offset-2"
              >
                {{ row.userId }}
              </NuxtLink>
              <span v-else class="text-muted-foreground">{{ $t('admin.banList.manual') }}</span>
            </TableCell>
            <TableCell>{{ row.actorEmail ?? row.actorId ?? $t('admin.audit.system') }}</TableCell>
            <TableCell class="whitespace-nowrap">{{ formatDateTime(row.createdAt) }}</TableCell>
            <TableCell v-if="canWrite">
              <Button
                variant="ghost"
                size="icon"
                :aria-label="$t('admin.banList.remove')"
                @click="openRemove(row)"
              >
                <Trash2 class="size-4" />
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <div class="border-t p-3">
        <SharedPaginationControls
          :page="pages.page.value"
          :page-count="pages.pageCount.value"
          :disabled="busy"
          :next-disabled="!pages.hasNext.value || busy"
          @update:page="goTo"
        />
      </div>
    </Card>

    <Dialog v-model:open="addOpen">
      <DialogContent class="max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('admin.banList.add') }}</DialogTitle>
          <DialogDescription>{{ $t('admin.banList.addHint') }}</DialogDescription>
        </DialogHeader>
        <form class="space-y-4" @submit.prevent="submitAdd">
          <div class="space-y-1.5">
            <Label for="ban-kind">{{ $t('admin.banList.columns.kind') }}</Label>
            <Select v-model="form.kind">
              <SelectTrigger id="ban-kind" class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem v-for="kind in BAN_ENTRY_KINDS" :key="kind" :value="kind">{{
                  $t(`admin.banList.kinds.${kind}`)
                }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="space-y-1.5">
            <Label for="ban-value">{{ $t('admin.banList.value') }}</Label>
            <Input
              id="ban-value"
              v-model="form.value"
              required
              minlength="3"
              maxlength="320"
              autocomplete="off"
              :placeholder="$t(`admin.banList.valuePlaceholder.${form.kind}`)"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="ban-reason">{{ $t('admin.actions.reason') }}</Label>
            <Select v-model="form.reason">
              <SelectTrigger id="ban-reason" class="w-full">
                <SelectValue :placeholder="$t('admin.actions.reasonPlaceholder')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="key in SANCTION_REASONS" :key="key" :value="key">{{
                  $t(`admin.reasons.${key}`)
                }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="space-y-1.5">
            <Label for="ban-note">{{ $t('admin.actions.note') }}</Label>
            <Textarea id="ban-note" v-model="form.note" rows="3" :maxlength="SANCTION_RULES.noteMax" />
            <p class="text-xs text-muted-foreground">
              {{ $t('admin.banList.noteHint', { min: SANCTION_RULES.noteMin }) }}
            </p>
          </div>
          <SharedFormError v-if="failure" :message="errorMessage(failure)" />
          <DialogFooter class="gap-2">
            <Button type="button" variant="ghost" :disabled="saving" @click="addOpen = false">{{
              $t('admin.actions.cancel')
            }}</Button>
            <Button type="submit" :disabled="saving || !addValid">
              <SharedSpinner v-if="saving" />
              {{ $t('admin.banList.addConfirm') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="removeOpen">
      <DialogContent class="max-w-md">
        <DialogHeader>
          <DialogTitle>{{ $t('admin.banList.removeTitle') }}</DialogTitle>
          <DialogDescription>
            {{
              $t('admin.banList.removeBody', {
                kind: formatEnum('admin.banList.kinds', removing?.kind),
                hash: removing?.hashPrefix ?? '',
              })
            }}
          </DialogDescription>
        </DialogHeader>
        <form class="space-y-4" @submit.prevent="submitRemove">
          <div class="space-y-1.5">
            <Label for="ban-remove-note">{{ $t('admin.actions.note') }}</Label>
            <Textarea
              id="ban-remove-note"
              v-model="removeNote"
              rows="3"
              :maxlength="SANCTION_RULES.noteMax"
            />
            <p class="text-xs text-muted-foreground">
              {{ $t('admin.banList.noteHint', { min: SANCTION_RULES.noteMin }) }}
            </p>
          </div>
          <SharedFormError v-if="failure" :message="errorMessage(failure)" />
          <DialogFooter class="gap-2">
            <Button type="button" variant="outline" :disabled="saving" @click="removeOpen = false">{{
              $t('admin.actions.cancel')
            }}</Button>
            <Button type="submit" variant="destructive" :disabled="saving || !removeValid">
              <SharedSpinner v-if="saving" />
              {{ $t('admin.banList.removeConfirm') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </section>
</template>
