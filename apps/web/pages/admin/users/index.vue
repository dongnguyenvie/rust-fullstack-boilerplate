<script setup lang="ts">
import { Users } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.users" :icon="Users" />
</template>
