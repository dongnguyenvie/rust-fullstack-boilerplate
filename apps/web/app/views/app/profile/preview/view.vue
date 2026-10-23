<script setup lang="ts">
import { ArrowLeft, X } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { useMyCardPreview } from '~/features/profile/composables/use-my-card-preview';
import { useMyPhotos } from '~/features/photos/composables/use-my-photos';
import { computed, onMounted, ref } from 'vue';
import { useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import ProfileCardFullProfile from '~/features/profile-card/components/full-profile.vue';
import ProfileCard from '~/features/profile-card/components/profile-card.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';

/**
 * PRO-40: my card and full profile exactly as the deck shows them (prompts,
 * an approved video and Spotify included, PRO-143..166). Phones see
 * the card and open the full profile from it; from `lg` up both sit side by side.
 */
const { t } = useI18n();
useHead({ title: () => t('profile.previewTitle') });

const photos = useMyPhotos();
const myCard = useMyCardPreview();
const failure = ref<ApiFailure | null>(null);
const fullOpen = ref(false);
const cardPhoto = ref(0);
const fullPhoto = ref(0);

async function load() {
  failure.value = null;
  const [cardFailure, photosFailure] = await Promise.all([myCard.refresh(), photos.refresh()]);
  failure.value = cardFailure ?? photosFailure;
}
onMounted(load);

const preview = myCard.card;
const hiddenPhotos = computed(() => photos.photos.value.length - (preview.value?.photos.length ?? 0));
</script>

<template>
  <div class="flex flex-col gap-6 px-4 py-6 md:px-8">
    <header class="flex items-center gap-3">
      <Button variant="ghost" size="icon" as-child>
        <NuxtLink :to="ROUTES.app.profile" :aria-label="$t('profile.backToEdit')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <div>
        <h1 class="text-2xl font-extrabold">{{ $t('profile.previewTitle') }}</h1>
        <p class="text-sm text-muted-foreground">{{ $t('profile.previewSubtitle') }}</p>
      </div>
    </header>

    <SharedLoadError v-if="failure" @retry="load" />
    <Skeleton v-else-if="!preview" class="mx-auto aspect-[3/4] w-full max-w-sm rounded-[1.625rem]" />
    <template v-else>
      <p v-if="hiddenPhotos > 0" class="rounded-lg bg-muted p-3 text-sm">
        {{ $t('profile.previewHiddenPhotos', { count: hiddenPhotos }, hiddenPhotos) }}
      </p>
      <div class="grid items-start gap-8 lg:grid-cols-2">
        <!-- The card stays in view while the full profile next to it scrolls (QA-20). -->
        <div class="mx-auto w-full max-w-sm lg:sticky lg:top-6" :class="{ 'hidden lg:block': fullOpen }">
          <ProfileCard v-model:photo-index="cardPhoto" :profile="preview" @open="fullOpen = true" />
        </div>
        <div class="relative mx-auto w-full max-w-sm" :class="fullOpen ? 'block' : 'hidden lg:block'">
          <Button
            variant="secondary"
            size="icon"
            class="absolute right-3 top-3 z-10 rounded-full lg:hidden"
            :aria-label="$t('profileCard.closeProfile')"
            @click="fullOpen = false"
          >
            <X class="size-5" />
          </Button>
          <ProfileCardFullProfile v-model:photo-index="fullPhoto" :profile="preview" />
        </div>
      </div>
    </template>
  </div>
</template>
