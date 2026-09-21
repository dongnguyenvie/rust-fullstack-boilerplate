<script setup lang="ts">
import { ROUTES } from '~/config/routes';
import { MessageKind } from '~/graphql/graphql';
import { mainPhoto, type MatchItem } from '../matches-types';

/**
 * MAT-20 "Messages": matches with at least one message, latest first, with
 * the last message (MAT-21) and the unread count. Opens the conversation;
 * the chat screen itself comes with the chat work.
 */
defineProps<{ items: MatchItem[] }>();

const { t } = useI18n();

/** MAT-21: ≤ 100 characters; a photo reads "📷 Photo". */
function preview(item: MatchItem): string {
  const last = item.lastMessage;
  if (!last) return '';
  const body = last.kind === MessageKind.PHOTO ? t('matches.photoMessage') : (last.text ?? '').slice(0, 100);
  return last.mine ? t('matches.youSaid', { text: body }) : body;
}

function to(item: MatchItem) {
  return item.conversationId ? ROUTES.app.conversation(item.conversationId) : ROUTES.app.match(item.id);
}
</script>

<template>
  <ul class="flex flex-col">
    <li v-for="item in items" :key="item.id">
      <NuxtLink :to="to(item)" class="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-muted">
        <Avatar class="size-14 shrink-0">
          <AvatarImage v-if="mainPhoto(item.other)" :src="mainPhoto(item.other)!" :alt="item.other.firstName ?? ''" />
          <AvatarFallback>{{ item.other.firstName?.[0] ?? '' }}</AvatarFallback>
        </Avatar>
        <span class="min-w-0 flex-1">
          <span class="block truncate font-semibold">{{ item.other.firstName }}</span>
          <span class="block truncate text-sm" :class="item.unreadCount ? 'font-semibold text-foreground' : 'text-muted-foreground'">
            {{ preview(item) }}
          </span>
        </span>
        <span
          v-if="item.unreadCount"
          class="flex min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground"
          :aria-label="$t('matches.unread', { count: item.unreadCount }, item.unreadCount)"
        >
          {{ item.unreadCount > 99 ? '99+' : item.unreadCount }}
        </span>
      </NuxtLink>
    </li>
  </ul>
</template>
