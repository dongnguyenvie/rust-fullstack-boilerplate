<script setup lang="ts">
import { useSyncSearchParamObjectToStore } from '~/core/router/use-sync-search-param-object-to-store';

// Mounted once for the whole application, equivalent to frontend-v2's
// PluginConnector. Every page can consume the same router-store state.
useSyncSearchParamObjectToStore();
</script>

<template>
  <span class="hidden" aria-hidden="true" />
</template>
