<script setup lang="ts">
import { Clapperboard, RefreshCw, Trash2 } from 'lucide-vue-next';
import { PROFILE_VIDEO_LIMITS } from '@repo/core';
import { PhotoModerationStatus } from '~/graphql';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { useMyVideo } from '../composables/use-my-video';
import { computed, onMounted, ref } from 'vue';
import { useI18n } from '#imports';
import { pushAlert } from '~/core/shell/alerts-store';
import SharedFormError from '~/shared/components/form-error.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import SharedSpinner from '~/shared/components/spinner.vue';
import { Badge } from '~/shared/ui/badge';
import { Button } from '~/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/shared/ui/dialog';
import { Skeleton } from '~/shared/ui/skeleton';

/**
 * PRO-154: the Edit profile "Video" section. The clip plays muted and looped
 * with its moderation status; Replace and Delete apply at once (not part of
 * the form Save).
 */
const { t, te } = useI18n();
const videoError = useErrorMessage('profile.video');
const state = useMyVideo();
const input = ref<HTMLInputElement | null>(null);
const deleteOpen = ref(false);

onMounted(() => void state.refresh());

const video = computed(() => state.video.value);
const accept = PROFILE_VIDEO_LIMITS.contentTypes.join(',');
const limits = {
  seconds: PROFILE_VIDEO_LIMITS.maxDurationMs / 1000,
  mb: Math.round(PROFILE_VIDEO_LIMITS.maxBytes / (1024 * 1024)),
};

const errorMessage = computed(() => {
  return videoError(state.failure.value, limits);
});

const rejectedReason = computed(() => {
  const reason = video.value?.rejectionReason;
  const key = `profile.video.reasons.${reason}`;
  return reason && te(key) ? t(key) : t('profile.video.reasons.generic');
});

function pick() {
  input.value?.click();
}

async function onFile(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = '';
  if (file && !(await state.upload(file))) pushAlert(t('profile.video.uploaded'), { status: 'success' });
}

async function confirmDelete() {
  deleteOpen.value = false;
  if (!(await state.deleteVideo())) pushAlert(t('profile.video.deleted'), { status: 'success' });
}
</script>

<template>
  <section
    class="flex flex-col gap-3 rounded-lg border border-border p-4"
    aria-labelledby="profile-video-title"
  >
    <div>
      <h2 id="profile-video-title" class="text-lg font-bold">{{ $t('profile.video.title') }}</h2>
      <p class="text-sm text-muted-foreground">{{ $t('profile.video.hint', limits) }}</p>
    </div>

    <input ref="input" type="file" class="hidden" :accept="accept" @change="onFile" />

    <SharedLoadError v-if="state.loadFailure.value" @retry="state.refresh" />
    <Skeleton v-else-if="state.loading.value && !video" class="aspect-[3/4] w-40 rounded-lg" />

    <div v-else-if="video" class="flex flex-wrap items-start gap-4">
      <div class="relative w-40 overflow-hidden rounded-lg bg-muted">
        <video
          :key="video.id"
          :src="video.url"
          class="aspect-[3/4] w-full object-cover"
          muted
          loop
          autoplay
          playsinline
          disablepictureinpicture
        />
        <Badge
          v-if="video.moderationStatus === PhotoModerationStatus.PENDING"
          variant="secondary"
          class="absolute left-2 top-2"
        >
          {{ $t('profile.video.underReview') }}
        </Badge>
        <Badge
          v-else-if="video.moderationStatus === PhotoModerationStatus.REJECTED"
          variant="destructive"
          class="absolute left-2 top-2"
        >
          {{ $t('profile.video.rejected') }}
        </Badge>
      </div>
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <p v-if="video.moderationStatus === PhotoModerationStatus.REJECTED" class="text-sm text-destructive">
          {{ rejectedReason }}
        </p>
        <p
          v-else-if="video.moderationStatus === PhotoModerationStatus.PENDING"
          class="text-sm text-muted-foreground"
        >
          {{ $t('profile.video.underReviewHint') }}
        </p>
        <div class="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="state.uploading.value || state.deleting.value"
            @click="pick"
          >
            <RefreshCw class="size-4" />
            {{ $t('profile.video.replace') }}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="text-destructive"
            :disabled="state.uploading.value || state.deleting.value"
            @click="deleteOpen = true"
          >
            <Trash2 class="size-4" />
            {{ $t('profile.video.delete') }}
          </Button>
        </div>
      </div>
    </div>

    <button
      v-else
      type="button"
      class="flex aspect-[3/4] w-40 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground disabled:opacity-60"
      :disabled="state.uploading.value"
      @click="pick"
    >
      <Clapperboard class="size-6" />
      {{ $t('profile.video.add') }}
    </button>

    <div v-if="state.uploading.value" class="flex items-center gap-3 text-sm" aria-live="polite">
      <SharedSpinner />
      <span>{{
        $t('profile.video.uploading', { percent: Math.round((state.progress.value ?? 0) * 100) })
      }}</span>
      <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          class="h-full bg-primary transition-[width]"
          :style="{ width: `${(state.progress.value ?? 0) * 100}%` }"
        />
      </div>
    </div>
    <SharedFormError :message="errorMessage" />

    <Dialog v-model:open="deleteOpen">
      <DialogContent class="max-w-sm">
        <DialogHeader>
          <DialogTitle>{{ $t('profile.video.deleteTitle') }}</DialogTitle>
          <DialogDescription>{{ $t('profile.video.deleteBody') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" @click="deleteOpen = false">{{ $t('profile.cancel') }}</Button>
          <Button variant="destructive" @click="confirmDelete">{{ $t('profile.video.delete') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>
