<script setup lang="ts">
import { Heart } from 'lucide-vue-next';

import { AnalyticsEvent, track } from '~/modules/analytics/analytics';

definePageMeta({ layout: 'app' });

const route = useRoute();
const id = computed(() => String(route.params.id));

onMounted(() => track(AnalyticsEvent.PROFILE_OPENED, { source: 'match' }));
</script>

<template>
  <SharedPagePlaceholder page-key="app.matchDetail" :icon="Heart" :params="{ id }" />
</template>
