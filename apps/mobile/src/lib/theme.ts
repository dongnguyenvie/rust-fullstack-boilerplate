import { useColorScheme } from 'react-native';

/** Ember & Plum values for places that need a raw colour (icons, native headers); mirrors global.css. */
const light = { ink: '#1B1530', muted: '#7A718B', primary: '#6A35F0', canvas: '#FBF8F6', surface: '#FFFFFF', line: '#ECE4DF', pass: '#F43F5E' };
const dark = { ink: '#F4F0FA', muted: '#9A90AD', primary: '#7C4DFF', canvas: '#110D19', surface: '#1A1424', line: '#2E2540', pass: '#F43F5E' };

export type ThemeColors = typeof light;

export function useThemeColors(): ThemeColors {
  return useColorScheme() === 'dark' ? dark : light;
}
