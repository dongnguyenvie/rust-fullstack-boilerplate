<script setup lang="ts">
import { BriefcaseBusiness, Check, GraduationCap, MapPin, Plane, Ruler, Search, User } from 'lucide-vue-next';
import { LIFESTYLE_FIELD_KEYS } from '@repo/core';
import { distanceLabelKm, passportCity, profileStream, type ProfileCardData } from '../profile-card-types';
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from '#imports';
import ProfileCardLifestyleChips from '~/features/profile-card/components/lifestyle-chips.vue';
import ProfileCardPromptCard from '~/features/profile-card/components/prompt-card.vue';
import ProfileCardSpotifyArtists from '~/features/profile-card/components/spotify-artists.vue';
import ProfileCardSpotifyTrack from '~/features/profile-card/components/spotify-track.vue';
import { Chip } from '~/shared/ui/chip';

/**
 * Everything on a member's public profile (PRO-38b), top to bottom: the first
 * photo, the video (PRO-154), name and age, the details, bio, then prompts
 * interleaved with the other photos (PRO-143), interests, lifestyle (PRO-86) and
 * Spotify (PRO-166). `photoIndex` (the card's photo, or the deck's arrow keys)
 * scrolls that photo into view.
 */
const props = defineProps<{ profile: ProfileCardData }>();
const photoIndex = defineModel<number>('photoIndex', { default: 0 });
const root = ref<HTMLElement | null>(null);
const { t } = useI18n();

const stream = computed(() => profileStream(props.profile));
const firstPhoto = computed(() => props.profile.photos[0] ?? null);
const artists = computed(() => props.profile.spotify?.topArtists.slice(0, 6) ?? []);
const anthem = computed(() => props.profile.spotify?.anthem ?? null);

function photoAlt(index: number) {
  return t('profileCard.photoAlt', {
    name: props.profile.firstName ?? '',
    position: index + 1,
    total: props.profile.photos.length,
  });
}

function scrollToPhoto(index: number, behavior: ScrollBehavior) {
  root.value?.querySelector(`[data-photo-index="${index}"]`)?.scrollIntoView({ block: 'start', behavior });
}
watch(photoIndex, (index) => scrollToPhoto(index, 'smooth'));
onMounted(() => {
  if (photoIndex.value > 0) scrollToPhoto(photoIndex.value, 'auto');
});

const distance = computed(() => distanceLabelKm(props.profile.distanceKm));

const hasLifestyle = computed(() => LIFESTYLE_FIELD_KEYS.some((key) => props.profile[key]));

const details = computed(() => {
  const p = props.profile;
  const rows: { icon: typeof User; text: string }[] = [];
  const city = passportCity(p);
  if (p.lookingFor) rows.push({ icon: Search, text: t(`profile.lookingFor.${p.lookingFor}`) });
  const job = [p.jobTitle, p.company].filter(Boolean).join(' · ');
  if (job) rows.push({ icon: BriefcaseBusiness, text: job });
  if (p.school) rows.push({ icon: GraduationCap, text: p.school });
  if (p.heightCm) rows.push({ icon: Ruler, text: t('profileCard.height', { cm: p.heightCm }) });
  if (p.gender) rows.push({ icon: User, text: t(`onboarding.genders.${p.gender}`) });
  if (city) rows.push({ icon: Plane, text: t('profileCard.passportIn', { city }) });
  else if (distance.value !== null) {
    rows.push({ icon: MapPin, text: t('profileCard.distance', { km: distance.value }, distance.value) });
  }
  return rows;
});
</script>

<template>
  <article
    ref="root"
    class="flex flex-col overflow-hidden rounded-[1.625rem] border border-border bg-card shadow-md"
  >
    <div class="aspect-[3/4] w-full bg-muted" data-photo-index="0">
      <img
        v-if="firstPhoto"
        :key="firstPhoto.id"
        :src="firstPhoto.url"
        :alt="photoAlt(0)"
        class="size-full object-cover"
        draggable="false"
      />
      <div v-else class="flex size-full items-center justify-center text-sm text-muted-foreground">
        {{ $t('profileCard.noPhotos') }}
      </div>
    </div>

    <video
      v-if="profile.video"
      :key="profile.video.id"
      :src="profile.video.url"
      class="aspect-[3/4] w-full bg-muted object-cover"
      muted
      loop
      autoplay
      playsinline
      disablepictureinpicture
      :aria-label="$t('profileCard.videoLabel', { name: profile.firstName ?? '' })"
    />

    <div class="flex flex-col gap-5 p-5">
      <div>
        <h2 class="flex items-center gap-2 text-28 font-extrabold leading-tight">
          {{ profile.firstName }}
          <span
            v-if="profile.age !== null && profile.age !== undefined"
            class="font-medium text-soft-foreground"
            >{{ profile.age }}</span
          >
          <span
            v-if="profile.verified"
            class="flex size-5 shrink-0 items-center justify-center rounded-full bg-super-like text-white"
            role="img"
            :aria-label="$t('profileCard.verified')"
          >
            <Check class="size-3" stroke-width="3.5" />
          </span>
        </h2>
        <p v-if="profile.recentlyActive" class="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <span class="size-[7px] shrink-0 rounded-full bg-like ring-3 ring-like/30" />
          {{ $t('profileCard.recentlyActive') }}
        </p>
      </div>

      <ul v-if="details.length" class="flex flex-col gap-2 text-sm">
        <li v-for="row in details" :key="row.text" class="flex items-center gap-2">
          <component :is="row.icon" class="size-4 shrink-0 text-muted-foreground" />
          <span>{{ row.text }}</span>
        </li>
      </ul>

      <section v-if="profile.bio">
        <h3 class="mb-1 text-xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
          {{ $t('profileCard.about') }}
        </h3>
        <p class="whitespace-pre-line text-sm text-soft-foreground">{{ profile.bio }}</p>
      </section>
    </div>

    <template
      v-for="item in stream"
      :key="item.kind === 'photo' ? `photo-${item.photo.id}` : `prompt-${item.prompt.key}`"
    >
      <div v-if="item.kind === 'photo'" class="aspect-[3/4] w-full bg-muted" :data-photo-index="item.index">
        <img
          :src="item.photo.url"
          :alt="photoAlt(item.index)"
          class="size-full object-cover"
          loading="lazy"
          draggable="false"
        />
      </div>
      <div v-else class="px-5 py-3">
        <ProfileCardPromptCard :prompt-key="item.prompt.key" :answer="item.prompt.answer" />
      </div>
    </template>

    <div
      v-if="profile.interests.length || hasLifestyle || artists.length || anthem"
      class="flex flex-col gap-5 p-5"
    >
      <section v-if="profile.interests.length">
        <h3 class="mb-2 text-xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
          {{ $t('profileCard.interests') }}
        </h3>
        <ul class="flex flex-wrap gap-2">
          <li v-for="key in profile.interests" :key="key">
            <Chip>{{ $t(`profile.interests.${key}`) }}</Chip>
          </li>
        </ul>
      </section>

      <section v-if="hasLifestyle">
        <h3 class="mb-2 text-xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
          {{ $t('profile.lifestyle.title') }}
        </h3>
        <ProfileCardLifestyleChips :profile="profile" />
      </section>

      <section v-if="artists.length">
        <h3 class="mb-2 text-xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
          {{ $t('profileCard.spotifyArtists') }}
        </h3>
        <ProfileCardSpotifyArtists :artists="artists" />
      </section>

      <section v-if="anthem">
        <h3 class="mb-2 text-xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
          {{ $t('profileCard.anthem') }}
        </h3>
        <ProfileCardSpotifyTrack :track="anthem" />
      </section>
    </div>
  </article>
</template>
