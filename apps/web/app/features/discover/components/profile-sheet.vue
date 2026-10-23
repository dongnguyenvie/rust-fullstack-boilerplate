<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core';
import { Heart, Star, X } from 'lucide-vue-next';
import { ReportContext, SwipeAction } from '~/graphql';
import type { ProfileCardData } from '~/features/profile-card/profile-card-types';
import ProfileCardFullProfile from '~/features/profile-card/components/full-profile.vue';
import SafetyActionsMenu from '~/features/safety/components/actions-menu.vue';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '~/shared/ui/sheet';

/**
 * The top card's full profile: a side panel from `md` up, a bottom sheet on
 * phones. Pass, super like and like here close the sheet and swipe the card;
 * the menu blocks or reports (SAF-1, SAF-9) and closes the sheet first.
 */
defineProps<{ profile: ProfileCardData | null }>();
const open = defineModel<boolean>('open', { required: true });
const photoIndex = defineModel<number>('photoIndex', { default: 0 });
const emit = defineEmits<{ swipe: [action: SwipeAction] }>();

const wide = useMediaQuery('(min-width: 768px)');

const actions = [
  {
    action: SwipeAction.PASS,
    icon: X,
    labelKey: 'discover.actions.pass',
    class: 'size-14 text-pass',
    iconClass: 'size-7',
  },
  {
    action: SwipeAction.SUPER_LIKE,
    icon: Star,
    labelKey: 'discover.actions.superLike',
    class: 'size-11 text-super-like',
    iconClass: 'size-5',
  },
  {
    action: SwipeAction.LIKE,
    icon: Heart,
    labelKey: 'discover.actions.like',
    class: 'size-14 text-like',
    iconClass: 'size-7',
  },
] as const;
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent
      :side="wide ? 'right' : 'bottom'"
      class="gap-0 overflow-hidden p-0"
      :class="wide ? 'w-full sm:max-w-md' : 'h-[92dvh] rounded-t-3xl'"
    >
      <SheetTitle class="sr-only">{{
        $t('profileCard.label', { name: profile?.firstName ?? '' })
      }}</SheetTitle>
      <SheetDescription class="sr-only">{{ $t('discover.keys.profileHint') }}</SheetDescription>
      <SafetyActionsMenu
        v-if="profile"
        class="absolute right-14 top-3 z-10 size-9 bg-background/80 backdrop-blur"
        :target="{ userId: profile.userId, name: profile.firstName ?? null, context: ReportContext.PROFILE }"
        @select="open = false"
      />
      <div v-if="profile" class="min-h-0 flex-1 overflow-y-auto">
        <ProfileCardFullProfile
          v-model:photo-index="photoIndex"
          :profile="profile"
          class="rounded-none shadow-none"
        />
      </div>
      <div class="flex items-center justify-center gap-5 border-t border-border bg-background p-4">
        <button
          v-for="item in actions"
          :key="item.action"
          type="button"
          class="flex items-center justify-center rounded-full bg-card shadow-lg transition-transform hover:scale-105"
          :class="item.class"
          :aria-label="$t(item.labelKey)"
          @click="emit('swipe', item.action)"
        >
          <component :is="item.icon" :class="item.iconClass" stroke-width="2.5" />
        </button>
      </div>
    </SheetContent>
  </Sheet>
</template>
