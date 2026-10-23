<script setup lang="ts">
import { LIFESTYLE_FIELDS, type LifestyleField } from '@repo/core';
import { Cigarette, Dumbbell, HandHeart, PawPrint, Salad, Sparkles, Wine } from 'lucide-vue-next';
import type { ProfileCardData } from '../profile-card-types';
import { computed } from 'vue';
import { Chip } from '~/shared/ui/chip';

/** PRO-86: one icon chip per set lifestyle field, in PRO-80 order. */
const props = defineProps<{ profile: Pick<ProfileCardData, LifestyleField> }>();

const ICONS: Record<LifestyleField, typeof Wine> = {
  smoking: Cigarette,
  drinking: Wine,
  workout: Dumbbell,
  pets: PawPrint,
  diet: Salad,
  zodiac: Sparkles,
  religion: HandHeart,
};

const chips = computed(() =>
  LIFESTYLE_FIELDS.flatMap(({ key }) => {
    const value = props.profile[key];
    return value ? [{ key, value, icon: ICONS[key] }] : [];
  }),
);
</script>

<template>
  <ul v-if="chips.length" class="flex flex-wrap gap-2">
    <li v-for="chip in chips" :key="chip.key" :title="$t(`profile.lifestyle.${chip.key}.title`)">
      <Chip>
        <component :is="chip.icon" class="text-muted-foreground" />
        {{ $t(`profile.lifestyle.${chip.key}.options.${chip.value}`) }}
      </Chip>
    </li>
  </ul>
</template>
