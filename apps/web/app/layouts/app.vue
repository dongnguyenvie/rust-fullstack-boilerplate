<script setup lang="ts">
// The web version of the member app. Phone-sized screens get the mobile app's
// bottom tab bar; from `md` up the tabs move to a left rail and the content
// stays in a phone-width column, the way the swipe deck is meant to be seen.
// Pages with `wide: true` in their meta (profile, settings) get room for two columns.
// From `lg` up a matches / messages sidebar sits next to the rail (except on
// the matches page, which shows the same lists, and the chat pages, which
// bring their own list). Pages with `fill: true` (chat) take the whole area.
import { ROUTES } from '~/core/navigation/routes';
import { useChatInbox } from '~/features/chat/composables/use-chat-inbox';
import { computed } from 'vue';
import { useHead, useRoute } from '#imports';
import CallsListener from '~/features/calls/components/listener.vue';
import ChatConversationList from '~/features/chat/components/conversation-list.vue';
import ChatListener from '~/features/chat/components/listener.vue';
import MatchesListener from '~/features/matches/components/listener.vue';
import MatchesSidebar from '~/features/matches/components/sidebar.vue';
import SafetyHost from '~/features/safety/components/host.vue';
import SafetyModerationNotice from '~/features/safety/components/moderation-notice.vue';
import SharedAppAlerts from '~/shared/components/app-alerts.vue';
import LayoutAppRail from '~/shared/layout/app-rail.vue';
import LayoutAppTabBar from '~/shared/layout/app-tab-bar.vue';

useHead({ htmlAttrs: { class: 'theme-app' } });
const route = useRoute();
const inbox = useChatInbox();
const showMatchesSidebar = computed(
  () =>
    route.path !== ROUTES.app.matches &&
    route.path !== ROUTES.app.chats &&
    !route.path.startsWith(`${ROUTES.app.chats}/`),
);
</script>

<template>
  <div class="theme-app flex min-h-[100dvh] bg-background">
    <LayoutAppRail class="hidden md:flex" />
    <MatchesSidebar v-if="showMatchesSidebar" class="hidden lg:flex">
      <template #messages>
        <ChatConversationList v-if="inbox.items.value.length" :items="inbox.items.value" />
        <p v-else class="px-2 py-8 text-center text-sm text-muted-foreground">
          {{ $t('matches.empty.messagesBody') }}
        </p>
      </template>
    </MatchesSidebar>
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Clears the fixed tab bar: h-16 plus the home-indicator inset. -->
      <main
        class="mx-auto w-full flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"
        :class="route.meta.fill ? 'max-w-none' : route.meta.wide ? 'max-w-6xl' : 'max-w-2xl'"
      >
        <slot />
      </main>
    </div>
    <LayoutAppTabBar class="md:hidden" />
  </div>
  <SharedAppAlerts />
  <MatchesListener />
  <ChatListener />
  <CallsListener />
  <SafetyHost />
  <SafetyModerationNotice />
</template>
