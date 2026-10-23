<script setup lang="ts">
// Public pages: landing, legal, support. Scope class on <html> too, so
// teleported UI (dialogs, dropdowns) rendered outside this tree resolves the
// same tokens.
useHead({ htmlAttrs: { class: 'theme-app' } });
</script>

<template>
  <div class="theme-app flex min-h-[100dvh] flex-col bg-background">
    <LayoutPublicHeader />
    <main class="flex-1">
      <slot />
    </main>
    <LayoutPublicFooter />
  </div>
  <SharedAppAlerts />
</template>
