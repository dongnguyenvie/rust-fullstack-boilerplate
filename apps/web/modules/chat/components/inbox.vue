<script setup lang="ts">
import { MessageCircle } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';

/** The conversation list pane (WEB-56): the whole screen on phones, the left pane from 768 px. */
defineProps<{ activeId?: string | null }>();

const inbox = useChatInbox();
</script>

<template>
  <div class="flex min-h-0 flex-col">
    <h1 class="px-4 pb-2 pt-4 text-2xl font-extrabold md:pt-6">{{ $t('pages.app.chat.title') }}</h1>
    <div class="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
      <div v-if="inbox.status.value === 'loading'" class="flex flex-col gap-3 px-2 pt-2">
        <div v-for="n in 6" :key="n" class="flex items-center gap-3">
          <Skeleton class="size-13 rounded-full" />
          <div class="flex flex-1 flex-col gap-2">
            <Skeleton class="h-4 w-1/3" />
            <Skeleton class="h-3 w-2/3" />
          </div>
        </div>
      </div>
      <SharedLoadError v-else-if="inbox.status.value === 'error'" @retry="inbox.load" />
      <SharedEmptyState
        v-else-if="!inbox.items.value.length"
        :icon="MessageCircle"
        :title="$t('chat.empty.title')"
        :description="$t('chat.empty.body')"
      >
        <Button as-child variant="outline" class="rounded-full">
          <NuxtLink :to="ROUTES.app.matches">{{ $t('chat.empty.action') }}</NuxtLink>
        </Button>
      </SharedEmptyState>
      <template v-else>
        <ChatConversationList :items="inbox.items.value" :active-id="activeId" />
        <Button
          v-if="inbox.hasMore.value"
          variant="ghost"
          size="sm"
          class="mt-2 w-full rounded-full"
          :disabled="inbox.loadingMore.value"
          @click="inbox.loadMore"
        >
          {{ $t('chat.loadMore') }}
        </Button>
      </template>
    </div>
  </div>
</template>
