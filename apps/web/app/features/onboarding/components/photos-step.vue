<script setup lang="ts">
import { PHOTO_LIMITS } from '@repo/core';
import { useMyPhotos } from '~/features/photos/composables/use-my-photos';
import type { OnboardingState } from '../composables/use-onboarding';
import { onMounted } from 'vue';
import PhotosPhotoGrid from '~/features/photos/components/photo-grid.vue';
import { Button } from '~/shared/ui/button';

const props = defineProps<{ state: OnboardingState }>();

/** PRO-7: at least two non-rejected photos; the grid saves each upload on its own. */
const photos = useMyPhotos();
onMounted(() => photos.refresh());
</script>

<template>
  <div class="flex flex-col gap-4">
    <PhotosPhotoGrid :state="photos" />
    <p class="text-sm text-muted-foreground">
      {{ $t('onboarding.photos.count', { count: photos.usableCount.value, min: PHOTO_LIMITS.min }) }}
    </p>
    <Button
      variant="primary"
      size="lg"
      :disabled="state.saving.value || photos.busy.value || !photos.hasMinimum.value"
      @click="props.state.refresh()"
    >
      {{ $t('onboarding.continue') }}
    </Button>
  </div>
</template>
