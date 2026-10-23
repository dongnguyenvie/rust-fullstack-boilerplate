<script setup lang="ts">
import { useItsAMatch } from '../composables/use-its-a-match';
import { Star } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { useMarkMatchSeen } from '../composables/use-mark-match-seen';
import { useMyMatchCard } from '../composables/use-my-match-card';
import { mainPhoto } from '../matches-types';
import { computed, watch } from 'vue';
import { NuxtLink } from '#components';
import { Avatar, AvatarFallback, AvatarImage } from '~/shared/ui/avatar';
import { Button } from '~/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/shared/ui/dialog';

/**
 * "It's a match" (MAT-10, MAT-11): both photos, "Send a message" and "Keep
 * swiping". Shows the head of the match queue; closing it shows the next.
 * Until chat lands, "Send a message" opens the conversation route placeholder.
 */
const itsAMatch = useItsAMatch();
const match = itsAMatch.current;

const me = useMyMatchCard();
const myPhoto = computed(() => mainPhoto(me.card.value));
watch(
  match,
  (value) => {
    if (value) void me.refresh();
  },
  { immediate: true },
);

const { markSeen } = useMarkMatchSeen();

const open = computed({
  get: () => match.value !== null,
  set: (value) => {
    if (!value) {
      // MAT-12: closing the screen marks the match seen.
      if (match.value) markSeen(match.value.matchId);
      itsAMatch.dismiss();
    }
  },
});

const messageTo = computed(() => {
  const value = match.value;
  if (!value) return ROUTES.app.matches;
  return value.conversationId
    ? ROUTES.app.chatDetail(value.conversationId)
    : ROUTES.app.matchDetail(value.matchId);
});

const otherPhoto = computed(() => mainPhoto(match.value?.other));
</script>

<template>
  <Dialog v-model:open="open">
    <!-- Mockup section 04: plum → rose with an ember glow, white type. -->
    <DialogContent
      class="max-w-sm overflow-hidden rounded-2xl border-0 bg-[radial-gradient(circle_at_50%_30%,rgb(255_138_61/55%),transparent_55%),linear-gradient(160deg,var(--plum-900)_0%,var(--plum-600)_55%,var(--rose-500)_100%)] p-0 text-white shadow-lg [&>button]:text-white/80"
    >
      <div v-if="match" class="flex flex-col items-center px-6 pb-7 pt-12 text-center">
        <DialogHeader class="items-center text-center sm:text-center">
          <DialogTitle class="font-display text-[2.625rem] font-bold italic leading-tight">{{
            $t('matches.itsAMatch.title')
          }}</DialogTitle>
          <DialogDescription class="text-white/85">
            {{ $t('matches.itsAMatch.body', { name: match.other.firstName ?? '' }) }}
          </DialogDescription>
        </DialogHeader>

        <div class="relative mb-7 mt-6 flex items-center justify-center">
          <Avatar class="size-[7.375rem] border-4 border-white shadow-[0_16px_40px_rgb(0_0_0/35%)]">
            <AvatarImage v-if="myPhoto" :src="myPhoto" :alt="$t('matches.itsAMatch.you')" />
            <AvatarFallback class="text-foreground">{{ me.card.value?.firstName?.[0] ?? '' }}</AvatarFallback>
          </Avatar>
          <Avatar class="-ml-6.5 size-[7.375rem] border-4 border-white shadow-[0_16px_40px_rgb(0_0_0/35%)]">
            <AvatarImage v-if="otherPhoto" :src="otherPhoto" :alt="match.other.firstName ?? ''" />
            <AvatarFallback class="text-foreground">{{ match.other.firstName?.[0] ?? '' }}</AvatarFallback>
          </Avatar>
          <span
            v-if="match.isSuperLike"
            class="absolute -bottom-2 left-1/2 flex size-10 -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-white bg-super-like shadow-lg"
          >
            <Star class="size-5 fill-current" stroke-width="1.5" />
          </span>
        </div>

        <p v-if="match.isSuperLike" class="mb-5 text-sm font-semibold text-white/90">
          {{ $t('matches.itsAMatch.superLike') }}
        </p>

        <div class="flex w-full flex-col gap-2.5">
          <Button as-child variant="primary" class="w-full">
            <NuxtLink :to="messageTo" @click="itsAMatch.dismiss()">{{
              $t('matches.itsAMatch.sendMessage')
            }}</NuxtLink>
          </Button>
          <Button
            variant="outline"
            class="w-full border-white/40 bg-transparent text-white hover:border-white/70 hover:bg-white/10 dark:hover:border-white/70"
            @click="itsAMatch.dismiss()"
          >
            {{ $t('matches.itsAMatch.keepSwiping') }}
          </Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
