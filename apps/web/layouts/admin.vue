<script setup lang="ts">
import { useAppStore } from '~/stores/app-store';

const appStore = useAppStore();

// Scope class on <html> too, so teleported UI (dialogs, dropdowns, selects)
// rendered outside this layout tree still resolves admin tokens.
useHead({ htmlAttrs: { class: 'theme-admin' } });
</script>

<template>
  <div class="theme-admin flex h-screen overflow-hidden bg-background">
    <LayoutAdminSidebar :collapsed="appStore.sidebarCollapsed" />

    <div class="flex min-w-0 flex-1 flex-col">
      <LayoutAdminHeader :sidebar-collapsed="appStore.sidebarCollapsed" @toggle-sidebar="appStore.toggleSidebar()" />
      <main class="flex-1 overflow-auto bg-background px-7 py-6">
        <slot />
      </main>
    </div>
  </div>
  <SharedAppAlerts />
</template>
