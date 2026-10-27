import * as Notifications from 'expo-notifications';
import { router, useGlobalSearchParams, usePathname, useSegments, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useClient } from 'urql';
import { useAuthRoute } from '@/features/auth';
import { onBeforeSignOut, useSessionState } from '@/core/session';
import { setPendingLink, takePendingLink, usePendingLink } from './pending-link-store';
import { PushPrompt } from './components/push-prompt';
import {
  clearBadge,
  pushSupported,
  readPushPermission,
  registerPush,
  requestPushPermission,
  setActiveCall,
  setActiveConversation,
  setUpNotifications,
  skipPushPrompt,
  unregisterPush,
  wasPrompted,
  type PushData,
} from './push';
import { reportError } from '@/core/observability';
import { hrefToPath, linkToRoute } from '@/core/navigation/links';
import { routes } from '@/core/navigation/routes';

setUpNotifications();

/** Responses already routed; the last response survives remounts, so it is skipped once handled. */
const handled = new Set<string>();

/** NTF-16: the push target, from `data.url` or, failing that, its type. */
function targetOf(response: Notifications.NotificationResponse): Href | null {
  const data = response.notification.request.content.data as PushData | undefined;
  const linked = linkToRoute(data?.url);
  if (linked) return linked;
  if (data?.type === 'incoming_call' && data.callId) return routes.call(data.callId);
  if (data?.type === 'verification_decided') return routes.verification;
  if (data?.conversationId) return routes.chat(data.conversationId);
  if (data?.matchId) return routes.matchDetail(data.matchId);
  return data?.type ? routes.discover : null;
}

function onResponse(response: Notifications.NotificationResponse | null) {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
  const id = response.notification.request.identifier;
  if (handled.has(id)) return;
  handled.add(id);
  const target = targetOf(response);
  if (target) setPendingLink(target);
}

/**
 * Push for the signed-in app (notifications.md): registers the token on sign-in and token
 * change, shows the pre-prompt once on Discover, routes taps (cold start too) once the member
 * is in the tabs, tracks the open conversation for the foreground handler and clears the badge
 * on the Chat tab. Mounted once in the root layout.
 */
export function PushSetup() {
  const ready = useAuthRoute() === 'tabs';
  const client = useClient();
  const pathname = usePathname();
  const screen = useSegments().join('/');
  const params = useGlobalSearchParams<{ conversationId?: string; callId?: string }>();
  const { member } = useSessionState();
  const pending = usePendingLink();
  const [prompt, setPrompt] = useState(false);

  useEffect(() => {
    void Notifications.getLastNotificationResponseAsync().then(onResponse, () => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(onResponse);
    const off = onBeforeSignOut(unregisterPush);
    return () => {
      sub.remove();
      off();
    };
  }, []);

  // Sign-in (or another member), app start, a new token, and coming back from the OS settings.
  useEffect(() => {
    if (!ready || !member?.id) return;
    const register = () => void registerPush(client).catch((e) => reportError(e, 'notifications.register'));
    register();
    const tokenSub = Notifications.addPushTokenListener(register);
    const appSub = AppState.addEventListener('change', (state) => state === 'active' && register());
    return () => {
      tokenSub.remove();
      appSub.remove();
    };
  }, [ready, member?.id, client]);

  // NTF-17: wait for the tabs and for `index` to redirect before opening the target.
  useEffect(() => {
    if (!ready || !pending || pathname === '/') return;
    const target = takePendingLink();
    if (target && hrefToPath(target) !== pathname) router.push(target);
  }, [ready, pending, pathname]);

  useEffect(() => {
    setActiveConversation(screen === 'chat/[conversationId]' ? (params.conversationId ?? null) : null);
    setActiveCall(screen === 'call/[callId]' ? (params.callId ?? null) : null);
    if (pathname === routes.chats) clearBadge();
  }, [screen, params.conversationId, params.callId, pathname]);

  // NTF-11: after onboarding, once, on Discover, while the OS has not been asked yet.
  useEffect(() => {
    if (!ready || pathname !== '/discover' || !pushSupported()) return;
    let live = true;
    void (async () => {
      if ((await wasPrompted()) || (await readPushPermission()) !== 'undetermined') return;
      if (live) setPrompt(true);
    })().catch((e) => reportError(e, 'notifications.prompt'));
    return () => {
      live = false;
    };
  }, [ready, pathname]);

  return (
    <PushPrompt
      open={prompt}
      onAllow={() => {
        setPrompt(false);
        void requestPushPermission()
          .then((p) => (p === 'granted' ? registerPush(client) : undefined))
          .catch((e) => reportError(e, 'notifications.register'));
      }}
      onSkip={() => {
        setPrompt(false);
        void skipPushPrompt();
      }}
    />
  );
}
