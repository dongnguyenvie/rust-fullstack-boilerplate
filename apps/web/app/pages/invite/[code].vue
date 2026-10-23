<script setup lang="ts">
import View from '~/views/invite/[code]/view.vue';
import { useRoute } from '#imports';

/** Public landing page of an invite link (SUB-36): shows the code and sends the visitor to sign in. */
const route = useRoute();
</script>

<template>
  <View :code="String(route.params.code ?? '')" />
</template>
