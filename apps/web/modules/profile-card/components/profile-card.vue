<script setup lang="ts">
import { BadgeCheck, BriefcaseBusiness, Info, MapPin, Plane } from 'lucide-vue-next';
import { distanceLabelKm, passportCity, type ProfileCardData } from '../profile-card-types';

/**
 * The deck card (DIS-13): photos, then name, age, job and distance over a
 * gradient. Discover renders it for every card and the profile preview
 * (PRO-40) renders the member's own; "open" asks the parent for the full
 * profile.
 */
const props = defineProps<{ profile: ProfileCardData }>();
const emit = defineEmits<{ open: [] }>();
const photoIndex = defineModel<number>('photoIndex', { default: 0 });

const distance = computed(() => distanceLabelKm(props.profile.distanceKm));
const city = computed(() => passportCity(props.profile));
const job = computed(() =>
  [props.profile.jobTitle, props.profile.company].filter(Boolean).join(' · '),
);
</script>

<template>
  <article
    class="relative aspect-[3/4] w-full overflow-hidden rounded-3xl bg-muted shadow-lg"
    :aria-label="$t('profileCard.label', { name: profile.firstName ?? '' })"
  >
    <ProfileCardPhotoCarousel v-model:index="photoIndex" :photos="profile.photos" :name="profile.firstName" />

    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-5 pb-5 pt-16 text-white"
    >
      <div class="flex items-end justify-between gap-3">
        <div class="min-w-0">
          <h2 class="truncate text-3xl font-bold">
            {{ profile.firstName }}
            <span v-if="profile.age !== null && profile.age !== undefined" class="font-normal">{{ profile.age }}</span>
            <BadgeCheck
              v-if="profile.verified"
              class="ml-1 inline size-6 fill-sky-500 align-middle text-white"
              :aria-label="$t('profileCard.verified')"
            />
          </h2>
          <p v-if="profile.recentlyActive" class="mt-1 flex items-center gap-1.5 text-sm">
            <span class="size-2.5 shrink-0 rounded-full bg-like" />
            {{ $t('profileCard.recentlyActive') }}
          </p>
          <p v-if="job" class="mt-1 flex items-center gap-1.5 truncate text-sm">
            <BriefcaseBusiness class="size-4 shrink-0" />
            <span class="truncate">{{ job }}</span>
          </p>
          <p v-if="city" class="mt-1 flex items-center gap-1.5 text-sm">
            <Plane class="size-4 shrink-0" />
            {{ $t('profileCard.passportIn', { city }) }}
          </p>
          <p v-else-if="distance !== null" class="mt-1 flex items-center gap-1.5 text-sm">
            <MapPin class="size-4 shrink-0" />
            {{ $t('profileCard.distance', { km: distance }, distance) }}
          </p>
        </div>
        <button
          type="button"
          class="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur transition-colors hover:bg-white/30"
          :aria-label="$t('profileCard.openProfile')"
          @click.stop="emit('open')"
        >
          <Info class="size-5" />
        </button>
      </div>
    </div>
  </article>
</template>
