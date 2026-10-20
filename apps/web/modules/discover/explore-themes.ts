import type { ExploreThemeKey } from '@repo/core';
import {
  BadgeCheck,
  Dumbbell,
  Gamepad2,
  Heart,
  Music,
  Palette,
  PartyPopper,
  PawPrint,
  Plane,
  Sparkles,
  Users,
  UtensilsCrossed,
} from 'lucide-vue-next';
import type { Component } from 'vue';

/** DIS-130: one icon per Explore theme; labels are `discover.explore.themes.<key>`. */
export const EXPLORE_THEME_ICONS: Record<ExploreThemeKey, Component> = {
  long_term: Heart,
  new_friends: Users,
  short_term: PartyPopper,
  verified: BadgeCheck,
  shared_interests: Sparkles,
  travel: Plane,
  foodies: UtensilsCrossed,
  music_lovers: Music,
  fitness: Dumbbell,
  creatives: Palette,
  gamers: Gamepad2,
  pet_lovers: PawPrint,
};
