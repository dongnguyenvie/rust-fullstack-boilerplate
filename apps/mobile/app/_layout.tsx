import '../global.css';
import '@/features/i18n';

import { registerGlobals } from '@livekit/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { LogBox } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStatusGate } from '@/features/app-status';
import { useAuthRoute } from '@/features/auth';
import { restoreLocale } from '@/features/i18n';
import { PushSetup } from '@/features/notifications';
import { ModerationNotice } from '@/features/safety/moderation-notice';
import { PurchaseSync } from '@/features/subscriptions';
import { sessionStore } from '@/features/session';
import { GraphqlProvider, refreshSession } from '@/lib/graphql';
import { initSentry, useObservability, wrapWithSentry } from '@/lib/observability';

initSentry();
// WebRTC globals for LiveKit video calls (CHA-104); once, before any room is created.
registerGlobals();

// NativeWind's css-interop reads `ImageBackground` from react-native at import time; the dev toast covers bottom buttons.
LogBox.ignoreLogs(['ImageBackground is deprecated']);

/** Signed-out, consent, onboarding and tabs groups; a guard flip sends the member to `index`, which redirects. */
function RootStack() {
  const route = useAuthRoute();

  // Cold start while signed in: refresh now so status / needsConsent come from the API (ACC-92).
  useEffect(() => {
    const { status, accessToken } = sessionStore.getState();
    if (status === 'signedIn' && !accessToken) refreshSession();
  }, [route === 'loading']);

  if (route === 'loading') return null;
  return (
    <>
      {route === 'tabs' ? <PurchaseSync /> : null}
      {route === 'tabs' ? <ModerationNotice /> : null}
      <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="legal" />
      <Stack.Screen name="support" />
      <Stack.Protected guard={route === 'auth' || route === 'consent'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={route === 'onboarding'}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={route === 'tabs'}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="safety" />
        <Stack.Screen name="chat/[conversationId]" />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        <Stack.Screen name="store" options={{ presentation: 'modal' }} />
        <Stack.Screen name="match" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="call/[callId]" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
      </Stack.Protected>
      </Stack>
    </>
  );
}

function RootLayout() {
  useObservability();
  useEffect(() => {
    restoreLocale();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <GraphqlProvider>
            <StatusBar style="dark" />
            <RootStack />
            <PushSetup />
            <PortalHost />
            <AppStatusGate />
          </GraphqlProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default wrapWithSentry(RootLayout);
