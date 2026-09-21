<script setup lang="ts">
import { Heart, Star } from 'lucide-vue-next';
import { useMutation, useQuery } from 'villus';
import { ROUTES } from '~/config/routes';
import { MarkMatchSeenDocument, MatchMeDocument } from '~/graphql/graphql';
import { mainPhoto } from '../matches-types';

/**
 * "It's a match" (MAT-10, MAT-11): both photos, "Send a message" and "Keep
 * swiping". Shows the head of the match queue; closing it shows the next.
 * Until chat lands, "Send a message" opens the conversation route placeholder.
 */
const itsAMatch = useItsAMatch();
const match = itsAMatch.current;

const me = useQuery({ query: MatchMeDocument, fetchOnMount: false });
const myPhoto = computed(() => mainPhoto(me.data.value?.myCardPreview));
watch(match, (value) => {
  if (value && !me.data.value) void me.execute();
}, { immediate: true });

const markSeen = useMutation(MarkMatchSeenDocument);

const open = computed({
  get: () => match.value !== null,
  set: (value) => {
    if (!value) {
      // MAT-12: closing the screen marks the match seen.
      if (match.value) void markSeen.execute({ matchId: match.value.matchId });
      itsAMatch.dismiss();
    }
  },
});

const messageTo = computed(() => {
  const value = match.value;
  if (!value) return ROUTES.app.matches;
  return value.conversationId ? ROUTES.app.conversation(value.conversationId) : ROUTES.app.match(value.matchId);
});

const otherPhoto = computed(() => mainPhoto(match.value?.other));
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-sm overflow-hidden rounded-3xl border-0 bg-gradient-to-b from-primary/90 to-primary p-0 text-primary-foreground">
      <div v-if="match" class="flex flex-col items-center gap-6 px-6 pb-6 pt-10 text-center">
        <DialogHeader class="items-center text-center sm:text-center">
          <DialogTitle class="text-4xl font-extrabold italic tracking-tight">{{ $t('matches.itsAMatch.title') }}</DialogTitle>
          <DialogDescription class="text-primary-foreground/85">
            {{ $t('matches.itsAMatch.body', { name: match.other.firstName ?? '' }) }}
          </DialogDescription>
        </DialogHeader>

        <div class="relative flex items-center justify-center">
          <Avatar class="size-28 -rotate-6 border-4 border-primary-foreground shadow-xl">
            <AvatarImage v-if="myPhoto" :src="myPhoto" :alt="$t('matches.itsAMatch.you')" />
            <AvatarFallback>{{ me.data.value?.myCardPreview.firstName?.[0] ?? '' }}</AvatarFallback>
          </Avatar>
          <span class="z-10 -mx-4 flex size-11 items-center justify-center rounded-full bg-primary-foreground text-primary shadow-lg">
            <component :is="match.isSuperLike ? Star : Heart" class="size-5" fill="currentColor" />
          </span>
          <Avatar class="size-28 rotate-6 border-4 border-primary-foreground shadow-xl">
            <AvatarImage v-if="otherPhoto" :src="otherPhoto" :alt="match.other.firstName ?? ''" />
            <AvatarFallback>{{ match.other.firstName?.[0] ?? '' }}</AvatarFallback>
          </Avatar>
        </div>

        <p v-if="match.isSuperLike" class="text-sm font-semibold">{{ $t('matches.itsAMatch.superLike') }}</p>

        <div class="flex w-full flex-col gap-2">
          <Button as-child size="lg" variant="secondary" class="rounded-full">
            <NuxtLink :to="messageTo" @click="itsAMatch.dismiss()">{{ $t('matches.itsAMatch.sendMessage') }}</NuxtLink>
          </Button>
          <Button
            size="lg"
            variant="ghost"
            class="rounded-full text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            @click="itsAMatch.dismiss()"
          >
            {{ $t('matches.itsAMatch.keepSwiping') }}
          </Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
