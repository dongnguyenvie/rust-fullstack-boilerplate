<script setup lang="ts">
import { pill } from '~/modules/admin/admin-status';
import { Loader2, MoreHorizontal, UserPlus } from 'lucide-vue-next';
import { RoleName } from '~/graphql/graphql';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { useAdminFormat } from '~/modules/admin/admin-format';
import { useAdminAccounts, type AdminAccountRow } from '~/modules/admin/composables/use-admin-accounts';
import { useAdminSessionStore } from '~/modules/admin/session/admin-session-store';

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
const { accounts, loading, error, pending, load, setRole, disable, enable, resetTotp, invite } = useAdminAccounts();

useHead({ title: () => `${t('pages.admin.admins.title')} · ${t('admin.consoleName')}` });
onMounted(load);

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
  const ok = kind === 'disable' ? await disable(account.id) : await resetTotp(account.id);
  confirming.value = null;
  if (ok) pushAlert(t(`admin.admins.${kind}.done`, { email: account.email }), { status: 'success' });
}

async function changeRole(account: AdminAccountRow, role: RoleName) {
  if (role === account.role) return;
  if (await setRole(account.id, role)) pushAlert(t('admin.admins.roleChanged', { email: account.email }), { status: 'success' });
}

async function reenable(account: AdminAccountRow) {
  if (await enable(account.id)) pushAlert(t('admin.admins.enable.done', { email: account.email }), { status: 'success' });
}

const isSelf = (account: AdminAccountRow) => account.id === store.admin?.id;
const isLocked = (account: AdminAccountRow) => !!account.lockedUntil && new Date(account.lockedUntil) > new Date();
</script>

<template>
  <section class="mx-auto w-full max-w-6xl space-y-4">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-extrabold">{{ $t('pages.admin.admins.title') }}</h1>
      <Button @click="inviteOpen = true"><UserPlus class="size-4" /> {{ $t('admin.admins.invite.button') }}</Button>
    </div>

    <Alert v-if="error" variant="destructive">
      <AlertDescription>{{ errorMessage(error) }}</AlertDescription>
    </Alert>

    <Card class="py-0">
      <div v-if="loading" class="flex justify-center py-16"><Loader2 class="size-6 animate-spin text-muted-foreground" /></div>
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.admins.columns.email') }}</TableHead>
            <TableHead>{{ $t('admin.admins.columns.role') }}</TableHead>
            <TableHead>{{ $t('admin.admins.columns.status') }}</TableHead>
            <TableHead>{{ $t('admin.admins.columns.totp') }}</TableHead>
            <TableHead>{{ $t('admin.admins.columns.lastSignIn') }}</TableHead>
            <TableHead class="w-12"><span class="sr-only">{{ $t('admin.admins.columns.actions') }}</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="account in accounts" :key="account.id" :class="{ 'opacity-60': pending === account.id }">
            <TableCell>
              {{ account.email }}
              <span v-if="isSelf(account)" class="text-muted-foreground">({{ $t('admin.admins.you') }})</span>
            </TableCell>
            <TableCell>
              <span v-if="isSelf(account) || account.status !== 'ACTIVE'">{{ $t(`admin.roles.${account.role.toLowerCase()}`) }}</span>
              <Select
                v-else
                :model-value="account.role"
                :disabled="pending === account.id"
                @update:model-value="(value) => changeRole(account, value as RoleName)"
              >
                <SelectTrigger class="h-8 w-36" :aria-label="$t('admin.admins.columns.role')"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="value in Object.values(RoleName)" :key="value" :value="value">
                    {{ $t(`admin.roles.${value.toLowerCase()}`) }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </TableCell>
            <TableCell>
              <div class="flex flex-wrap gap-1">
                <Badge v-bind="pill(account.status === 'ACTIVE' ? 'success' : 'muted')">{{ $t(`admin.admins.status.${account.status}`) }}</Badge>
                <Badge v-if="isLocked(account)" v-bind="pill('warning')">
                  {{ $t('admin.admins.locked') }}
                </Badge>
                <Badge v-if="account.mustChangePassword" variant="secondary">{{ $t('admin.admins.mustChangePassword') }}</Badge>
              </div>
            </TableCell>
            <TableCell>{{ account.totpEnabled ? $t('admin.admins.totpOn') : $t('admin.admins.totpOff') }}</TableCell>
            <TableCell>{{ formatDateTime(account.lastSignInAt) }}</TableCell>
            <TableCell>
              <DropdownMenu v-if="!isSelf(account)">
                <DropdownMenuTrigger as-child>
                  <Button variant="ghost" size="icon" :disabled="pending === account.id" :aria-label="$t('admin.admins.columns.actions')">
                    <MoreHorizontal class="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem v-if="account.totpEnabled" @select="confirming = { kind: 'resetTotp', account }">
                    {{ $t('admin.admins.resetTotp.button') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    v-if="account.status === 'ACTIVE'"
                    class="text-destructive"
                    @select="confirming = { kind: 'disable', account }"
                  >
                    {{ $t('admin.admins.disable.button') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem v-else @select="reenable(account)">{{ $t('admin.admins.enable.button') }}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>

    <AdminAdminsInviteDialog v-model:open="inviteOpen" :invite="invite" />
    <AdminConfirmDialog
      v-model:open="confirmOpen"
      :title="confirming ? $t(`admin.admins.${confirming.kind}.title`) : ''"
      :body="confirming ? $t(`admin.admins.${confirming.kind}.body`, { email: confirming.account.email }) : ''"
      :confirm-label="confirming ? $t(`admin.admins.${confirming.kind}.button`) : ''"
      destructive
      :busy="pending !== null"
      @confirm="runConfirmed"
    />
  </section>
</template>
