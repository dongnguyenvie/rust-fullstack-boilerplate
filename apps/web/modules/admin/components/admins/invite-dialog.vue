<script setup lang="ts">
import { Check, Copy } from 'lucide-vue-next';
import { RoleName } from '~/graphql/graphql';
import type { AdminOperationError } from '../../admin-client';
import type { AdminInviteResult } from '../../composables/use-admin-accounts';
import { useAdminErrorMessage } from '../../admin-errors';

/**
 * Invite an admin (admin.md Admin accounts): email and role. The temporary
 * password is shown once here, next to whether the invite email went out
 * (ADM-21); the new admin must change it and enrol TOTP at first sign-in.
 */
const props = defineProps<{
  invite: (email: string, role: RoleName) => Promise<AdminInviteResult>;
}>();
const open = defineModel<boolean>('open', { required: true });

const errorMessage = useAdminErrorMessage();
const email = ref('');
const role = ref<RoleName>(RoleName.MODERATOR);
const saving = ref(false);
const error = ref<AdminOperationError | null>(null);
const temporaryPassword = ref<string | null>(null);
const emailQueued = ref(false);
const copied = ref(false);

const emailValid = computed(() => /^\S+@\S+\.\S+$/.test(email.value.trim()));

watch(open, (isOpen) => {
  if (!isOpen) return;
  email.value = '';
  role.value = RoleName.MODERATOR;
  error.value = null;
  temporaryPassword.value = null;
  copied.value = false;
});

async function submit() {
  if (!emailValid.value) return;
  saving.value = true;
  const result = await props.invite(email.value.trim(), role.value);
  saving.value = false;
  error.value = result.error;
  temporaryPassword.value = result.temporaryPassword;
  emailQueued.value = result.inviteEmailQueued;
}

async function copy() {
  if (!temporaryPassword.value) return;
  await navigator.clipboard.writeText(temporaryPassword.value);
  copied.value = true;
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-md">
      <DialogHeader>
        <DialogTitle>{{ $t('admin.admins.invite.title') }}</DialogTitle>
        <DialogDescription>
          {{ temporaryPassword ? $t('admin.admins.invite.created', { email }) : $t('admin.admins.invite.body') }}
        </DialogDescription>
      </DialogHeader>

      <template v-if="temporaryPassword">
        <div class="flex items-center gap-2 rounded-md border bg-muted/40 p-3">
          <code class="flex-1 break-all font-mono text-sm">{{ temporaryPassword }}</code>
          <Button size="icon" variant="ghost" :aria-label="$t('admin.signIn.copy')" @click="copy">
            <Check v-if="copied" class="size-4 text-success" />
            <Copy v-else class="size-4" />
          </Button>
        </div>
        <p class="text-sm text-muted-foreground">
          {{ $t(emailQueued ? 'admin.admins.invite.emailQueued' : 'admin.admins.invite.emailNotQueued') }}
          {{ $t('admin.admins.invite.onceOnly') }}
        </p>
        <DialogFooter>
          <Button @click="open = false">{{ $t('admin.admins.invite.done') }}</Button>
        </DialogFooter>
      </template>

      <form v-else class="space-y-4" @submit.prevent="submit">
        <div class="grid gap-2">
          <Label for="admin-invite-email">{{ $t('admin.admins.columns.email') }}</Label>
          <Input id="admin-invite-email" v-model="email" type="email" autocomplete="off" required />
        </div>
        <div class="grid gap-2">
          <Label for="admin-invite-role">{{ $t('admin.admins.columns.role') }}</Label>
          <Select v-model="role">
            <SelectTrigger id="admin-invite-role" class="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem v-for="value in Object.values(RoleName)" :key="value" :value="value">
                {{ $t(`admin.roles.${value.toLowerCase()}`) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p v-if="error" class="text-sm text-destructive" role="alert">{{ errorMessage(error) }}</p>
        <DialogFooter class="gap-2">
          <Button type="button" variant="outline" @click="open = false">{{ $t('admin.actions.cancel') }}</Button>
          <Button type="submit" :disabled="!emailValid || saving">{{ $t('admin.admins.invite.submit') }}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
