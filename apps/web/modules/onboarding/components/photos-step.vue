<script setup lang="ts">
import { useMyPhotos } from '~/modules/photos/composables/use-my-photos';
import { PHOTOS_MIN } from '~/modules/photos/photo-limits';
import type { OnboardingState } from '../composables/use-onboarding';

const props = defineProps<{ state: OnboardingState }>();

/** PRO-7: at least two non-rejected photos; the grid saves each upload on its own. */
const photos = useMyPhotos();
onMounted(() => photos.load());
</script>

<template>
  <div class="flex flex-col gap-4">
    <PhotosPhotoGrid :state="photos" />
    <p class="text-sm text-muted-foreground">
      {{ $t('onboarding.photos.count', { count: photos.usableCount.value, min: PHOTOS_MIN }) }}
    </p>
    <Button
      size="lg"
      class="h-11 rounded-full"
      :disabled="state.saving.value || photos.busy.value || !photos.hasMinimum.value"
      @click="props.state.refresh()"
    >
      {{ $t('onboarding.continue') }}
    </Button>
  </div>
</template>
