<script setup lang="ts">
import type { SpotifyArtist } from '~/core/api/__generated__/member/models';

/** PRO-166: round artist images with names; each opens the artist in Spotify. */
defineProps<{ artists: readonly SpotifyArtist[] }>();
</script>

<template>
  <ul class="grid grid-cols-3 gap-3">
    <li v-for="artist in artists" :key="artist.id">
      <a
        :href="artist.spotifyUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="flex flex-col items-center gap-1.5 text-center"
        :aria-label="$t('profileCard.openInSpotify', { name: artist.name })"
      >
        <img
          v-if="artist.imageUrl"
          :src="artist.imageUrl"
          alt=""
          class="aspect-square w-full rounded-full object-cover"
          loading="lazy"
        />
        <span v-else class="aspect-square w-full rounded-full bg-muted" />
        <span class="line-clamp-2 text-xs font-medium">{{ artist.name }}</span>
      </a>
    </li>
  </ul>
</template>
