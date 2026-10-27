import { Redirect, useLocalSearchParams } from 'expo-router';
import { isExploreTheme } from '@repo/core';
import { DiscoverScreen } from '@/features/discover';
import { routes } from '@/core/navigation/routes';

/** DIS-133: one Explore theme deck; an unknown theme goes back to Discover. */
export default function ExploreThemeScreen() {
  const { theme } = useLocalSearchParams<{ theme: string }>();
  if (!theme || !isExploreTheme(theme)) return <Redirect href={routes.discover} />;
  return <DiscoverScreen key={theme} theme={theme} />;
}
