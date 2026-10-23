<script setup lang="ts">
import { PHOTO_LIMITS } from '@repo/core';
import { Eye, Settings } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { useMyPhotos } from '~/features/photos/composables/use-my-photos';
import { useProfileEditor } from '~/features/profile/composables/use-profile-editor';
import SaveBar from './save-bar.vue';
import { computed, onMounted } from 'vue';
import { onBeforeRouteLeave, useHead, useI18n, useRoute, useRouter } from '#imports';
import { NuxtLink } from '#components';
import { pushAlert } from '~/core/shell/alerts-store';
import PhotosPhotoGrid from '~/features/photos/components/photo-grid.vue';
import ProfileDetailsForm from '~/features/profile/components/profile-details-form.vue';
import ProfileSpotifyCard from '~/features/profile/components/spotify-card.vue';
import ProfileVerificationStatus from '~/features/profile/components/verification-status.vue';
import ProfileVideoCard from '~/features/profile/components/video-card.vue';
import SharedFormError from '~/shared/components/form-error.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';

/**
 * Edit profile: photos, video and Spotify on the left, fields on the right
 * from `lg` up, one column on phones. Photo changes save as they happen
 * (WEB-31..34); the fields save together from the sticky bar, shown once
 * something changed. The video and Spotify sections (PRO-154, PRO-166) also
 * apply at once.
 */
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const photos = useMyPhotos();
const editor = useProfileEditor();

useHead({ title: () => t('profile.title') });

async function loadAll() {
  await Promise.all([editor.refresh(), photos.refresh()]);
}
onMounted(() => {
  void loadAll();
  spotifyReturn();
});

/** PRO-160: the API sends the browser back here with `?spotify=connected|denied|failed`. */
function spotifyReturn() {
  const result = route.query.spotify;
  if (typeof result !== 'string') return;
  if (result === 'connected') pushAlert(t('profile.spotify.result.connected'), { status: 'success' });
  else if (result === 'denied') pushAlert(t('profile.spotify.result.denied'), { status: 'info' });
  else pushAlert(t('profile.spotify.result.failed'), { status: 'error' });
  const { spotify: _spotify, ...query } = route.query;
  void router.replace({ query });
}

const errorMessage = useErrorMessage('profile');
const formErrorMessage = computed(() => errorMessage(editor.failure.value));

async function save() {
  if (!(await editor.save())) pushAlert(t('profile.saved'), { status: 'success' });
}

onBeforeRouteLeave(() => {
  if (editor.dirty.value && !window.confirm(t('profile.leaveConfirm'))) return false;
});
</script>

<template>
  <div class="flex flex-col gap-6 px-4 py-6 md:px-8">
    <header class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold">{{ $t('profile.title') }}</h1>
      <div class="flex items-center gap-2">
        <Button variant="outline" size="sm" as-child>
          <NuxtLink :to="ROUTES.app.profilePreview">
            <Eye class="size-4" />
            {{ $t('profile.preview') }}
          </NuxtLink>
        </Button>
        <Button variant="ghost" size="icon" as-child>
          <NuxtLink :to="ROUTES.app.settings" :aria-label="$t('settings.title')">
            <Settings class="size-5" />
          </NuxtLink>
        </Button>
      </div>
    </header>

    <SharedLoadError v-if="editor.loadFailure.value" @retry="loadAll" />

    <div
      v-else
      class="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:items-start"
    >
      <section
        class="flex flex-col gap-3 lg:col-start-1 lg:row-start-1"
        :aria-labelledby="'profile-photos-title'"
      >
        <h2 id="profile-photos-title" class="text-lg font-bold">{{ $t('profile.photos') }}</h2>
        <PhotosPhotoGrid :state="photos" />
        <ProfileVerificationStatus />
        <SharedFormError
          v-if="!photos.hasMinimum.value && !photos.loading.value"
          :message="$t('profile.photosBelowMinimum', { min: PHOTO_LIMITS.min })"
        />
        <p v-if="editor.profile.value?.paused" class="rounded-lg bg-muted p-3 text-sm">
          {{ $t('profile.pausedNote') }}
          <NuxtLink :to="ROUTES.app.settings" class="font-medium underline">{{
            $t('settings.title')
          }}</NuxtLink>
        </p>
      </section>

      <section
        class="flex flex-col gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        :aria-labelledby="'profile-details-title'"
      >
        <h2 id="profile-details-title" class="text-lg font-bold">{{ $t('profile.details') }}</h2>
        <div v-if="!editor.form.value" class="flex flex-col gap-3">
          <Skeleton v-for="i in 5" :key="i" class="h-12 w-full" />
        </div>
        <form v-else id="profile-form" class="flex flex-col gap-6" @submit.prevent="save">
          <ProfileDetailsForm :editor="editor" />
        </form>
      </section>

      <!-- QA-20: on desktop video and Spotify sit under the photos so the left column is not empty; phones keep them last -->
      <div class="flex flex-col gap-6 lg:col-start-1 lg:row-start-2">
        <ProfileVideoCard />
        <ProfileSpotifyCard />
      </div>
    </div>

    <!--
      Save bar: a child of the page column, not of the form, so `sticky` can hold it
      above the tab bar even while the form starts below the fold (a sticky box never
      leaves its parent). Shown only with unsaved changes or a save error.
    -->
    <SaveBar :editor="editor" :error-message="formErrorMessage" />
  </div>
</template>
