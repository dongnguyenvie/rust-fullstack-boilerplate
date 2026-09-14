<script setup lang="ts">
import { LogOut } from 'lucide-vue-next';
import { useAuthStore } from '~/stores/auth-store';
import { ROUTES } from '~/config/routes';

const authStore = useAuthStore();
const router = useRouter();

const user = computed(() => authStore.user);

const initials = computed(() => user.value?.name?.charAt(0)?.toUpperCase() || '?');

async function signOut() {
  authStore.clearAuth();
  await router.push(ROUTES.auth.signIn);
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" class="flex h-auto items-center gap-2 rounded-md border border-border px-2.5 py-1.5">
        <div class="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
          {{ initials }}
        </div>
        <span class="hidden text-sm font-medium sm:inline">{{ user?.name ?? $t('admin.signedOut') }}</span>
      </Button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end" class="w-52">
      <DropdownMenuLabel v-if="user" class="font-normal">
        <p class="text-sm font-medium">{{ user.name }}</p>
        <p class="truncate text-xs text-muted-foreground">{{ user.email }}</p>
      </DropdownMenuLabel>
      <DropdownMenuSeparator v-if="user" />
      <DropdownMenuItem class="cursor-pointer text-destructive focus:text-destructive" @click="signOut">
        <LogOut class="mr-2 size-4" />
        {{ $t('auth.signOut') }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
