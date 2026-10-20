<script setup lang="ts">
import { MessagesSquare } from 'lucide-vue-next';

definePageMeta({ layout: 'app', fill: true });

const { t } = useI18n();
useHead({ title: () => t('chat.title') });
</script>

<template>
  <ChatPanes>
    <SharedEmptyState
      :icon="MessagesSquare"
      :title="$t('chat.pick.title')"
      :description="$t('chat.pick.body')"
      class="m-auto"
    />
  </ChatPanes>
</template>
