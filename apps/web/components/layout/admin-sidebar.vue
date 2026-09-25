<script setup lang="ts">
import { ADMIN_NAV, ROUTES } from '~/config/routes';
import { ADMIN_NAV_ICONS } from '~/config/nav-icons';
import { useAdminPermissions } from '~/modules/admin/admin-permissions';

defineProps<{
  collapsed: boolean;
}>();

const route = useRoute();
const { can } = useAdminPermissions();

/** Only the screens the admin's role can open (ADM-7). */
const items = computed(() => ADMIN_NAV.filter((item) => can(item.permission)));

/** The dashboard is `/admin` itself, so only an exact match counts for it. */
function isActive(path: string) {
  if (path === ROUTES.admin.dashboard) return route.path === path;
  return route.path === path || route.path.startsWith(`${path}/`);
}
</script>

<template>
  <aside
    class="flex h-full flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-200"
    :class="collapsed ? 'w-[60px]' : 'w-[240px]'"
  >
    <div class="flex h-14 shrink-0 items-center border-b border-sidebar-border px-3">
      <NuxtLink :to="ROUTES.admin.dashboard" class="flex items-center gap-2">
        <span class="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary p-1.5 text-sidebar-primary-foreground">
          <SharedBrandMark class="size-full" />
        </span>
        <span :class="collapsed ? 'sr-only' : 'text-sm font-semibold'">{{ $t('admin.consoleName') }}</span>
      </NuxtLink>
    </div>

    <nav class="flex-1 space-y-0.5 overflow-auto px-2 py-3" :aria-label="$t('nav.admin.label')">
      <NuxtLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors"
        :class="isActive(item.to)
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground'"
        :title="collapsed ? $t(item.labelKey) : undefined"
      >
        <component :is="ADMIN_NAV_ICONS[item.icon]" class="size-4 shrink-0" />
        <!-- sr-only rather than v-if: a collapsed icon-only link still needs
             an accessible name. -->
        <span :class="collapsed ? 'sr-only' : undefined">{{ $t(item.labelKey) }}</span>
      </NuxtLink>
    </nav>
  </aside>
</template>
