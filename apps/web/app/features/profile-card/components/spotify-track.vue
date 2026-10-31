<script setup lang="ts">
import { Music } from 'lucide-vue-next';
import type { SpotifyTrack } from '~/core/api/__generated__/member/models';

/** PRO-166: an anthem row (album art, title, artists) that opens the track in Spotify. */
defineProps<{ track: SpotifyTrack }>();
</script>

<template>
  <a
    :href="track.spotifyUrl"
    target="_blank"
    rel="noopener noreferrer"
    class="flex items-center gap-3 rounded-xl bg-muted/60 p-2 transition-colors hover:bg-muted"
    :aria-label="$t('profileCard.openInSpotify', { name: track.title })"
  >
    <img
      v-if="track.imageUrl"
      :src="track.imageUrl"
      alt=""
      class="size-12 shrink-0 rounded object-cover"
      loading="lazy"
    />
    <span v-else class="flex size-12 shrink-0 items-center justify-center rounded bg-muted"
      ><Music class="size-5 text-muted-foreground"
    /></span>
    <span class="min-w-0 flex-1">
      <span class="block truncate text-sm font-semibold">{{ track.title }}</span>
      <span class="block truncate text-xs text-muted-foreground">{{ (track.artists ?? []).join(', ') }}</span>
    </span>
  </a>
</template>
