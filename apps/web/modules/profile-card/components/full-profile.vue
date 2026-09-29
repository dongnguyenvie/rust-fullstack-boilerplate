<script setup lang="ts">
import { BadgeCheck, BriefcaseBusiness, GraduationCap, MapPin, Plane, Ruler, Search, User } from 'lucide-vue-next';
import { LIFESTYLE_FIELD_KEYS } from '@repo/core';
import { distanceLabelKm, passportCity, type ProfileCardData } from '../profile-card-types';

/**
 * Everything on a member's public profile (PRO-38b), in the order the deck's
 * "open profile" shows it: photos, name and age, the details, bio, interests,
 * lifestyle (PRO-86).
 */
const props = defineProps<{ profile: ProfileCardData }>();
const photoIndex = defineModel<number>('photoIndex', { default: 0 });

const { t } = useI18n();
const distance = computed(() => distanceLabelKm(props.profile.distanceKm));

const hasLifestyle = computed(() => LIFESTYLE_FIELD_KEYS.some((key) => props.profile[key]));

const details = computed(() => {
  const p = props.profile;
  const rows: { icon: typeof User; text: string }[] = [];
  const city = passportCity(p);
  if (p.lookingFor) rows.push({ icon: Search, text: t(`lookingFor.${p.lookingFor}`) });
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
  <article class="flex flex-col overflow-hidden rounded-3xl bg-card shadow-lg">
    <div class="aspect-[3/4] w-full">
      <ProfileCardPhotoCarousel v-model:index="photoIndex" :photos="profile.photos" :name="profile.firstName" />
    </div>

    <div class="flex flex-col gap-5 p-5">
      <div>
        <h2 class="text-3xl font-bold">
          {{ profile.firstName }}
          <span v-if="profile.age !== null && profile.age !== undefined" class="font-normal">{{ profile.age }}</span>
          <BadgeCheck
            v-if="profile.verified"
            class="ml-1 inline size-6 fill-sky-500 align-middle text-white"
            :aria-label="$t('profileCard.verified')"
          />
        </h2>
        <p v-if="profile.recentlyActive" class="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <span class="size-2.5 shrink-0 rounded-full bg-like" />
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
        <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {{ $t('profileCard.about') }}
        </h3>
        <p class="whitespace-pre-line text-sm">{{ profile.bio }}</p>
      </section>

      <section v-if="profile.interests.length">
        <h3 class="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {{ $t('profileCard.interests') }}
        </h3>
        <ul class="flex flex-wrap gap-2">
          <li v-for="key in profile.interests" :key="key" class="rounded-full border border-border px-3 py-1 text-sm">
            {{ $t(`interests.${key}`) }}
          </li>
        </ul>
      </section>

      <section v-if="hasLifestyle">
        <h3 class="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {{ $t('lifestyle.title') }}
        </h3>
        <ProfileCardLifestyleChips :profile="profile" />
      </section>
    </div>
  </article>
</template>
