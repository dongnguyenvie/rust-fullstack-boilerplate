<script setup lang="ts">
import { UserCog } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.admins" :icon="UserCog" />
</template>
