<script setup lang="ts">
import { MoreHorizontal, UserPlus } from 'lucide-vue-next';
import { RoleName, AdminStatus } from '~/graphql';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import {
  useAdminAccounts,
  type AdminAccountRow,
} from '~/features/admin-accounts/composables/use-admin-accounts';
import { useAdminSessionStore } from '~/features/admin/session/admin-session-store';

/**
 * Admin accounts (admin.md Admin accounts, `admin:write`): list, invite,
 * change role, disable / enable, reset TOTP. Your own row has no controls
 * (ADM-16); `LAST_ADMIN` and `SELF_CHANGE` from the API are shown as errors.
 */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const store = useAdminSessionStore();
const errorMessage = useAdminErrorMessage();
const { formatDateTime } = useAdminFormat();
const { accounts, loading, failure, pending, refresh, setRole, disable, enable, resetTotp, invite } =
  useAdminAccounts();

useHead({ title: () => t('admin.accounts.title') });
onMounted(refresh);

const inviteOpen = ref(false);

type Confirmable = 'disable' | 'resetTotp';
const confirming = ref<{ kind: Confirmable; account: AdminAccountRow } | null>(null);
const confirmOpen = computed({
  get: () => confirming.value !== null,
  set: (value: boolean) => {
    if (!value) confirming.value = null;
  },
});

async function runConfirmed() {
  if (!confirming.value) return;
  const { kind, account } = confirming.value;
  const failed = kind === 'disable' ? await disable(account.id) : await resetTotp(account.id);
  confirming.value = null;
  if (!failed) pushAlert(t(`admin.accounts.${kind}.done`, { email: account.email }), { status: 'success' });
}

async function changeRole(account: AdminAccountRow, role: RoleName) {
  if (role === account.role) return;
  if (!(await setRole(account.id, role)))
    pushAlert(t('admin.accounts.roleChanged', { email: account.email }), { status: 'success' });
}

async function reenable(account: AdminAccountRow) {
  if (!(await enable(account.id)))
    pushAlert(t('admin.accounts.enable.done', { email: account.email }), { status: 'success' });
}

const isSelf = (account: AdminAccountRow) => account.id === store.admin?.id;
const isLocked = (account: AdminAccountRow) =>
  !!account.lockedUntil && new Date(account.lockedUntil) > new Date();
</script>

<template>
  <section class="w-full space-y-4">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-extrabold">{{ $t('admin.accounts.title') }}</h1>
      <Button @click="inviteOpen = true"
        ><UserPlus class="size-4" /> {{ $t('admin.accounts.invite.button') }}</Button
      >
    </div>

    <Alert v-if="failure" variant="destructive">
      <AlertDescription>{{ errorMessage(failure) }}</AlertDescription>
    </Alert>

    <Card class="py-0">
      <SharedSpinner v-if="loading" pane />
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.accounts.columns.email') }}</TableHead>
            <TableHead>{{ $t('admin.accounts.columns.role') }}</TableHead>
            <TableHead>{{ $t('admin.accounts.columns.status') }}</TableHead>
            <TableHead>{{ $t('admin.accounts.columns.totp') }}</TableHead>
            <TableHead>{{ $t('admin.accounts.columns.lastSignIn') }}</TableHead>
            <TableHead class="w-12"
              ><span class="sr-only">{{ $t('admin.accounts.columns.actions') }}</span></TableHead
            >
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="account in accounts"
            :key="account.id"
            :class="{ 'opacity-60': pending === account.id }"
          >
            <TableCell>
              {{ account.email }}
              <span v-if="isSelf(account)" class="text-muted-foreground"
                >({{ $t('admin.accounts.you') }})</span
              >
            </TableCell>
            <TableCell>
              <span v-if="isSelf(account) || account.status !== AdminStatus.ACTIVE">{{
                $t(`admin.roles.${account.role.toLowerCase()}`)
              }}</span>
              <Select
                v-else
                :model-value="account.role"
                :disabled="pending === account.id"
                @update:model-value="(value) => changeRole(account, value as RoleName)"
              >
                <SelectTrigger class="h-8 w-36" :aria-label="$t('admin.accounts.columns.role')"
                  ><SelectValue
                /></SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="value in Object.values(RoleName)" :key="value" :value="value">
                    {{ $t(`admin.roles.${value.toLowerCase()}`) }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </TableCell>
            <TableCell>
              <div class="flex flex-wrap gap-1">
                <Badge variant="soft" :tone="account.status === AdminStatus.ACTIVE ? 'success' : 'muted'">{{
                  $t(`admin.accounts.status.${account.status}`)
                }}</Badge>
                <Badge v-if="isLocked(account)" variant="soft" tone="warning">
                  {{ $t('admin.accounts.locked') }}
                </Badge>
                <Badge v-if="account.mustChangePassword" variant="secondary">{{
                  $t('admin.accounts.mustChangePassword')
                }}</Badge>
              </div>
            </TableCell>
            <TableCell>{{
              account.totpEnabled ? $t('admin.accounts.totpOn') : $t('admin.accounts.totpOff')
            }}</TableCell>
            <TableCell>{{ formatDateTime(account.lastSignInAt) }}</TableCell>
            <TableCell>
              <DropdownMenu v-if="!isSelf(account)">
                <DropdownMenuTrigger as-child>
                  <Button
                    variant="ghost"
                    size="icon"
                    :disabled="pending === account.id"
                    :aria-label="$t('admin.accounts.columns.actions')"
                  >
                    <MoreHorizontal class="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    v-if="account.totpEnabled"
                    @select="confirming = { kind: 'resetTotp', account }"
                  >
                    {{ $t('admin.accounts.resetTotp.button') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    v-if="account.status === AdminStatus.ACTIVE"
                    class="text-destructive"
                    @select="confirming = { kind: 'disable', account }"
                  >
                    {{ $t('admin.accounts.disable.button') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem v-else @select="reenable(account)">{{
                    $t('admin.accounts.enable.button')
                  }}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>

    <AdminAccountsInviteDialog v-model:open="inviteOpen" :invite="invite" />
    <AdminConfirmDialog
      v-model:open="confirmOpen"
      :title="confirming ? $t(`admin.accounts.${confirming.kind}.title`) : ''"
      :body="
        confirming ? $t(`admin.accounts.${confirming.kind}.body`, { email: confirming.account.email }) : ''
      "
      :confirm-label="confirming ? $t(`admin.accounts.${confirming.kind}.button`) : ''"
      destructive
      :busy="pending !== null"
      @confirm="runConfirmed"
    />
  </section>
</template>
