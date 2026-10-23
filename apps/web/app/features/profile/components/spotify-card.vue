<script setup lang="ts">
import { Music, X } from 'lucide-vue-next';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { useSpotify } from '../composables/use-spotify';
import { computed, onMounted, ref } from 'vue';
import { useI18n } from '#imports';
import { pushAlert } from '~/core/shell/alerts-store';
import ProfileCardSpotifyArtists from '~/features/profile-card/components/spotify-artists.vue';
import ProfileCardSpotifyTrack from '~/features/profile-card/components/spotify-track.vue';
import ProfileAnthemPickerDialog from '~/features/profile/components/anthem-picker-dialog.vue';
import SharedFormError from '~/shared/components/form-error.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import SharedSpinner from '~/shared/components/spinner.vue';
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
 * PRO-166: the Edit profile "Spotify" section: Connect, or the top artists, the
 * anthem picker and Disconnect. Every action applies at once.
 */
const { t } = useI18n();
const spotifyError = useErrorMessage('profile.spotify');
const state = useSpotify();
const pickerOpen = ref(false);
const disconnectOpen = ref(false);

onMounted(() => void state.refresh());

const spotify = computed(() => state.spotify.value);
const artists = computed(() => spotify.value?.topArtists.slice(0, 6) ?? []);

const errorMessage = computed(() => {
  return spotifyError(state.failure.value);
});

async function pickAnthem(trackId: string) {
  pickerOpen.value = false;
  if (!(await state.setAnthem(trackId))) pushAlert(t('profile.spotify.anthemSaved'), { status: 'success' });
}

async function confirmDisconnect() {
  disconnectOpen.value = false;
  if (!(await state.disconnect())) pushAlert(t('profile.spotify.disconnected'), { status: 'success' });
}
</script>

<template>
  <section
    class="flex flex-col gap-3 rounded-lg border border-border p-4"
    aria-labelledby="profile-spotify-title"
  >
    <div class="flex items-start justify-between gap-3">
      <div>
        <h2 id="profile-spotify-title" class="text-lg font-bold">{{ $t('profile.spotify.title') }}</h2>
        <p class="text-sm text-muted-foreground">
          {{
            spotify?.displayName
              ? $t('profile.spotify.connectedAs', { name: spotify.displayName })
              : $t(spotify ? 'profile.spotify.connectedHint' : 'profile.spotify.hint')
          }}
        </p>
      </div>
      <Button
        v-if="spotify"
        type="button"
        variant="ghost"
        size="sm"
        class="shrink-0 text-destructive"
        :disabled="state.busy.value"
        @click="disconnectOpen = true"
      >
        {{ $t('profile.spotify.disconnect') }}
      </Button>
    </div>

    <SharedLoadError v-if="state.loadFailure.value" @retry="state.refresh" />
    <Skeleton v-else-if="state.loading.value && !spotify" class="h-20 w-full rounded-lg" />

    <Button
      v-else-if="!spotify"
      type="button"
      class="self-start rounded-full bg-spotify text-black hover:bg-spotify/90"
      :disabled="state.busy.value"
      @click="state.connect"
    >
      <SharedSpinner v-if="state.connecting.value" />
      <Music v-else class="size-4" />
      {{ $t('profile.spotify.connect') }}
    </Button>

    <template v-else>
      <div v-if="artists.length" class="flex flex-col gap-2">
        <h3 class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {{ $t('profile.spotify.topArtists') }}
        </h3>
        <ProfileCardSpotifyArtists :artists="artists" />
      </div>
      <p v-else class="text-sm text-muted-foreground">{{ $t('profile.spotify.noArtists') }}</p>

      <div class="flex flex-col gap-2">
        <h3 class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {{ $t('profile.spotify.anthem') }}
        </h3>
        <div v-if="spotify.anthem" class="flex items-center gap-2">
          <ProfileCardSpotifyTrack :track="spotify.anthem" class="min-w-0 flex-1" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            :disabled="state.busy.value"
            :aria-label="$t('profile.spotify.clearAnthem')"
            @click="state.setAnthem(null)"
          >
            <X class="size-4" />
          </Button>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="self-start"
          :disabled="state.busy.value"
          @click="pickerOpen = true"
        >
          {{ $t(spotify.anthem ? 'profile.spotify.changeAnthem' : 'profile.spotify.chooseAnthem') }}
        </Button>
      </div>
    </template>

    <SharedFormError :message="errorMessage" />

    <ProfileAnthemPickerDialog
      v-if="spotify"
      v-model:open="pickerOpen"
      :current-id="spotify.anthem?.id ?? null"
      @pick="pickAnthem"
    />

    <Dialog v-model:open="disconnectOpen">
      <DialogContent class="max-w-sm">
        <DialogHeader>
          <DialogTitle>{{ $t('profile.spotify.disconnectTitle') }}</DialogTitle>
          <DialogDescription>{{ $t('profile.spotify.disconnectBody') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" @click="disconnectOpen = false">{{ $t('profile.cancel') }}</Button>
          <Button variant="destructive" @click="confirmDisconnect">{{
            $t('profile.spotify.disconnect')
          }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>
