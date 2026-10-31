<script setup lang="ts">
import { BriefcaseBusiness, Check, Info, MapPin, Plane } from 'lucide-vue-next';
import {
  distanceLabelKm,
  passportCity,
  toProfileCardView,
  type ProfileCardData,
} from '../profile-card-types';
import { computed } from 'vue';
import ProfileCardPhotoCarousel from './photo-carousel.vue';

/**
 * The deck card (DIS-13): photos, then name, age, job and distance over a
 * gradient, with the first interests as glass chips. Discover renders it for every card and the profile preview
 * (PRO-40) renders the member's own; "open" asks the parent for the full
 * profile.
 */
const props = defineProps<{ profile: ProfileCardData }>();
const view = computed(() => toProfileCardView(props.profile));
const emit = defineEmits<{ open: [] }>();
const photoIndex = defineModel<number>('photoIndex', { default: 0 });

const distance = computed(() => distanceLabelKm(props.profile.distanceKm));
const city = computed(() => passportCity(props.profile));
/** A peek, not the list: the full profile shows them all. */
const interests = computed(() => view.value.interests.slice(0, 3));
const job = computed(() => [props.profile.jobTitle, props.profile.company].filter(Boolean).join(' · '));
</script>

<template>
  <article
    class="relative aspect-[3/4] w-full overflow-hidden rounded-[1.625rem] bg-muted shadow-md"
    :aria-label="$t('profileCard.label', { name: profile.firstName ?? '' })"
  >
    <ProfileCardPhotoCarousel v-model:index="photoIndex" :photos="view.photos" :name="profile.firstName" />

    <div class="pointer-events-none absolute inset-x-0 bottom-0 bg-photo-overlay px-5 pb-5 pt-20 text-white">
      <div class="flex items-end justify-between gap-3">
        <div class="min-w-0">
          <h2 class="flex min-w-0 items-center gap-2 text-28 font-extrabold leading-tight">
            <span class="truncate">{{ profile.firstName }}</span>
            <span
              v-if="profile.age !== null && profile.age !== undefined"
              class="shrink-0 font-medium opacity-90"
              >{{ profile.age }}</span
            >
            <span
              v-if="profile.verified"
              class="flex size-5 shrink-0 items-center justify-center rounded-full bg-super-like"
              role="img"
              :aria-label="$t('profileCard.verified')"
            >
              <Check class="size-3" stroke-width="3.5" />
            </span>
          </h2>
          <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-13 opacity-90">
            <span v-if="profile.recentlyActive" class="flex items-center gap-1.5">
              <span class="size-[7px] shrink-0 rounded-full bg-like ring-3 ring-like/30" />
              {{ $t('profileCard.recentlyActive') }}
            </span>
            <span v-if="city" class="flex items-center gap-1.5">
              <Plane class="size-3.5 shrink-0" />
              {{ $t('profileCard.passportIn', { city }) }}
            </span>
            <span v-else-if="distance !== null" class="flex items-center gap-1.5">
              <MapPin class="size-3.5 shrink-0" />
              {{ $t('profileCard.distance', { km: distance }, distance) }}
            </span>
          </div>
          <p v-if="job" class="mt-1 flex items-center gap-1.5 truncate text-13 opacity-90">
            <BriefcaseBusiness class="size-3.5 shrink-0" />
            <span class="truncate">{{ job }}</span>
          </p>
          <ul v-if="interests.length" class="mt-2.5 flex flex-wrap gap-1.5">
            <li
              v-for="key in interests"
              :key="key"
              class="rounded-full bg-white/20 px-2.5 py-1 text-2xs font-bold backdrop-blur-sm"
            >
              {{ $t(`profile.interests.${key}`) }}
            </li>
          </ul>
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
