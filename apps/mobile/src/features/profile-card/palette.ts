import { useColorScheme } from 'react-native';

/** Ember & Plum semantic colours (mockups/heart-flint-redesign.html): the same in light and dark. */
export const LIKE = '#10B981';
export const PASS = '#F43F5E';
export const SUPER_LIKE = '#3B82F6';
export const BOOST = '#A855F7';
export const GOLD = '#F5B83D';
export const ROSE = '#F43F73';
export const PLUM = '#6A35F0';
/** Likes-you tile and paid-plan accents. */
export const GOLD_GRADIENT = ['#F5B83D', '#FF8A3D'] as const;

const LIGHT = {
  /** Plum for icons and active states: plum 600 on light, plum 300 on dark. */
  accent: '#6A35F0',
  ink: '#1B1530',
  ink2: '#4B4360',
  muted: '#7A718B',
  line: '#ECE4DF',
  surface: '#FFFFFF',
  surface2: '#F6F1EE',
  canvas: '#FBF8F6',
};
const DARK: typeof LIGHT = {
  accent: '#B69CFF',
  ink: '#F4F0FA',
  ink2: '#CFC6DE',
  muted: '#9A90AD',
  line: '#2E2540',
  surface: '#1A1424',
  surface2: '#221A2F',
  canvas: '#110D19',
};

export type Palette = typeof LIGHT;

/** Hex values for props that take a colour (icons, SVG, tab bar); class names follow the scheme on their own. */
export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? DARK : LIGHT;
}
