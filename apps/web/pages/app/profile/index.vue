<script setup lang="ts">
import { Eye, Settings } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { useMyPhotos } from '~/modules/photos/composables/use-my-photos';
import { PHOTOS_MIN } from '~/modules/photos/photo-limits';
import { useProfileEditor } from '~/modules/profile/composables/use-profile-editor';

definePageMeta({ layout: 'app', wide: true });

/**
 * Edit profile: photos on the left, fields on the right from `lg` up, one
 * column on phones. Photo changes save as they happen (WEB-31..34); the
 * fields save together from the bar at the bottom. The video and Spotify
 * sections (PRO-154, PRO-166) also apply at once.
 */
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const photos = useMyPhotos();
const editor = useProfileEditor();

useHead({ title: () => t('profile.title') });

async function loadAll() {
  await Promise.all([editor.load(), photos.load()]);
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

const formErrorMessage = computed(() => {
  const code = editor.formError.value;
  if (!code) return null;
  return t(code === 'NETWORK' || code === 'ENTITLEMENT_REQUIRED' ? `profile.errors.${code}` : 'profile.errors.generic');
});

async function save() {
  if (await editor.save()) pushAlert(t('profile.saved'), { status: 'success' });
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

    <SharedLoadError v-if="editor.loadFailed.value" @retry="loadAll" />

    <div v-else class="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section class="flex flex-col gap-3 lg:sticky lg:top-6 lg:self-start" :aria-labelledby="'profile-photos-title'">
        <h2 id="profile-photos-title" class="text-lg font-bold">{{ $t('profile.photos') }}</h2>
        <PhotosPhotoGrid :state="photos" />
        <ProfileVerificationStatus />
        <p v-if="!photos.hasMinimum.value && !photos.loading.value" class="text-sm text-destructive" role="alert">
          {{ $t('profile.photosBelowMinimum', { min: PHOTOS_MIN }) }}
        </p>
        <p v-if="editor.profile.value?.paused" class="rounded-lg bg-muted p-3 text-sm">
          {{ $t('profile.pausedNote') }}
          <NuxtLink :to="ROUTES.app.settings" class="font-medium underline">{{ $t('settings.title') }}</NuxtLink>
        </p>
      </section>

      <section class="flex flex-col gap-3" :aria-labelledby="'profile-details-title'">
        <h2 id="profile-details-title" class="text-lg font-bold">{{ $t('profile.details') }}</h2>
        <div v-if="!editor.form.value" class="flex flex-col gap-3">
          <Skeleton v-for="i in 5" :key="i" class="h-12 w-full" />
        </div>
        <form v-else class="flex flex-col gap-6" @submit.prevent="save">
          <ProfileDetailsForm :editor="editor" />
          <div
            class="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex flex-col gap-2 rounded-lg border border-border bg-background/95 p-3 shadow-lg backdrop-blur md:bottom-4"
          >
            <p v-if="formErrorMessage" class="text-sm text-destructive" role="alert">{{ formErrorMessage }}</p>
            <div class="flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" :disabled="!editor.dirty.value || editor.saving.value" @click="editor.discard()">
                {{ $t('profile.discard') }}
              </Button>
              <Button type="submit" variant="primary" class="px-6" :disabled="!editor.canSave.value">
                {{ editor.saving.value ? $t('profile.saving') : $t('profile.save') }}
              </Button>
            </div>
          </div>
        </form>
        <ProfileVideoCard class="mt-3" />
        <ProfileSpotifyCard />
      </section>
    </div>
  </div>
</template>
