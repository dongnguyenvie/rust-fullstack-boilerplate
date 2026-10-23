<script setup lang="ts">
const { t } = useI18n();
useTitleTemplate(() => t('brand.name'));
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
