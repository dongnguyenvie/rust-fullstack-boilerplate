<script setup lang="ts">
definePageMeta({ layout: 'app', fill: true });

const route = useRoute();
const id = computed(() => String(route.params.id));
</script>

<template>
  <ChatPanes :active-id="id">
    <ChatConversation :key="id" :conversation-id="id" />
  </ChatPanes>
</template>
