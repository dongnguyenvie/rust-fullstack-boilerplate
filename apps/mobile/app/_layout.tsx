import '../global.css';
import '@/features/i18n';

import { PortalHost } from '@rn-primitives/portal';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { restoreLocale } from '@/features/i18n';
import { GraphqlProvider } from '@/lib/graphql';

export default function RootLayout() {
  useEffect(() => {
    restoreLocale();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <GraphqlProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
          </Stack>
          <PortalHost />
        </GraphqlProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
