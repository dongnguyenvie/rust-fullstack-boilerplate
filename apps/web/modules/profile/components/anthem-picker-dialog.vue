<script setup lang="ts">
import { watchDebounced } from '@vueuse/core';
import { Check, Loader2, Search } from 'lucide-vue-next';
import { getActiveClient, type Client } from 'villus';
import {
  SearchSpotifyTracksDocument,
  SpotifyTopTracksDocument,
  type SearchSpotifyTracksQuery,
  type SpotifyTopTracksQuery,
  type SpotifyTrackFieldsFragment,
} from '~/graphql/graphql';
import { operationFailure } from '~/modules/auth/auth-errors';

/** PRO-162: pick the anthem from my top tracks, or search the Spotify catalog. */
const props = defineProps<{ currentId: string | null }>();
const emit = defineEmits<{ pick: [trackId: string] }>();
const open = defineModel<boolean>('open', { required: true });

const { t, te } = useI18n();
const client = getActiveClient() as Client;
const query = ref('');
const topTracks = ref<SpotifyTrackFieldsFragment[] | null>(null);
const results = ref<SpotifyTrackFieldsFragment[] | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
let searchSeq = 0;

const searching = computed(() => query.value.trim().length > 0);
const tracks = computed(() => (searching.value ? results.value : topTracks.value) ?? []);

const errorMessage = computed(() => {
  if (!error.value) return null;
  const key = `profile.spotify.errors.${error.value}`;
  return t(te(key) ? key : 'profile.spotify.errors.generic');
});

async function loadTopTracks() {
  loading.value = true;
  error.value = null;
  const result = await client.executeQuery<SpotifyTopTracksQuery>({ query: SpotifyTopTracksDocument, cachePolicy: 'network-only' });
  loading.value = false;
  if (result.error || !result.data) error.value = operationFailure(result.error!).code;
  else topTracks.value = result.data.spotifyTopTracks;
}

watch(open, (isOpen) => {
  if (!isOpen) return;
  query.value = '';
  results.value = null;
  if (!topTracks.value) void loadTopTracks();
});

watchDebounced(
  query,
  async (value) => {
    const q = value.trim();
    const seq = ++searchSeq;
    if (!q) {
      results.value = null;
      return;
    }
    loading.value = true;
    error.value = null;
    const result = await client.executeQuery<SearchSpotifyTracksQuery>({ query: SearchSpotifyTracksDocument, variables: { input: { query: q } }, cachePolicy: 'network-only' });
    if (seq !== searchSeq) return;
    loading.value = false;
    if (result.error || !result.data) error.value = operationFailure(result.error!).code;
    else results.value = result.data.searchSpotifyTracks;
  },
  { debounce: 350 },
);
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[85dvh] max-w-md flex-col">
      <DialogHeader>
        <DialogTitle>{{ $t('profile.spotify.pickerTitle') }}</DialogTitle>
        <DialogDescription>{{ $t(searching ? 'profile.spotify.searchResults' : 'profile.spotify.yourTopTracks') }}</DialogDescription>
      </DialogHeader>
      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="query" class="pl-9" :placeholder="$t('profile.spotify.searchPlaceholder')" :aria-label="$t('profile.spotify.searchPlaceholder')" />
      </div>
      <p v-if="errorMessage" class="text-sm text-destructive" role="alert">{{ errorMessage }}</p>
      <div v-if="loading && !tracks.length" class="flex justify-center py-8"><Loader2 class="size-5 animate-spin text-muted-foreground" /></div>
      <ul v-else class="-mx-2 min-h-0 flex-1 overflow-y-auto" :class="{ 'opacity-60': loading }">
        <li v-for="track in tracks" :key="track.id">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted"
            @click="emit('pick', track.id)"
          >
            <img v-if="track.imageUrl" :src="track.imageUrl" alt="" class="size-11 shrink-0 rounded object-cover" loading="lazy" />
            <span v-else class="size-11 shrink-0 rounded bg-muted" />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium">{{ track.title }}</span>
              <span class="block truncate text-xs text-muted-foreground">{{ track.artists.join(', ') }}</span>
            </span>
            <Check v-if="track.id === props.currentId" class="size-4 shrink-0 text-primary" :aria-label="$t('profile.spotify.currentAnthem')" />
          </button>
        </li>
        <li v-if="!loading && !error && tracks.length === 0" class="px-3 py-6 text-center text-sm text-muted-foreground">
          {{ $t('profile.spotify.noTracks') }}
        </li>
      </ul>
    </DialogContent>
  </Dialog>
</template>
