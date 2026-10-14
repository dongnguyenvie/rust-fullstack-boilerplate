import { VideoTrack, VideoView } from '@livekit/react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Track } from 'livekit-client';
import { Flag, Mic, MicOff, Phone, PhoneOff, SwitchCamera, Video, VideoOff } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Vibration, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useClient } from 'urql';
import { ReportContext, CallStatus } from '@repo/core';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/components/ui/avatar';
import { findConversation } from '@/features/chat';

import { memberBlocked, ReportSheet, type SafetyTarget } from '@/features/safety';
import { ActiveCallDocument, AnswerCallDocument, DeclineCallDocument, EndCallDocument, KeepCallAliveDocument } from '@/graphql';
import { FINAL_STATUSES, markCallLeft, putCall, setScreenCall, useCall } from './calls-store';
import { askCallPermissions } from './permissions';
import { useCallMedia } from './use-call-media';
import { routes } from '@/lib/routes';
import { COLORS, GRADIENTS, withAlpha } from '@/lib/colors';

/** CHA-110: the callee's own ring timer, in case the `MISSED` event never arrives. */
const RING_MS = 30_000;
/** CHA-113. */
const KEEP_ALIVE_MS = 20_000;
/** CHA-119: "Not available right now", "No answer" and "Call ended" stay this long. */
const CLOSE_MS = 2000;
/** Mockup Ember & Plum night: plum 900 into the dark canvas, behind the photo while no video shows. */
/** Vibrate 1 s, pause 1 s, repeated while it rings (CHA-118). */
const RING_PATTERN = [0, 1000, 1000];

type Phase = 'loading' | 'incoming' | 'ringing' | 'live' | 'over' | 'elsewhere';

/** CHA-119: mm:ss from `answeredAt`. */
function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function RoundButton({ label, onPress, color = withAlpha(COLORS.white, 0.15), size = 60, children }: {
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  children: ReactNode;
}) {
  return (
    <Pressable
      className="items-center justify-center rounded-full border border-white/15 active:opacity-70"
      style={{ width: size, height: size, backgroundColor: color, shadowColor: COLORS.black, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6 }}
      onPress={onPress}
      aria-label={label}
      role="button"
    >
      {children}
    </Pressable>
  );
}

/**
 * The full-screen video call (chat.md Video call, CHA-108..120): incoming (photo, name,
 * Decline / Accept, vibration), outgoing ("Ringing…" over the callee's photo) and in-call
 * (the other member full screen, my preview in a corner, mic / camera / flip, a mm:ss
 * timer). End and Report are always visible; Report ends the call first (CHA-115).
 * Leaving the screen ends the call (CHA-120); a call answered on another device just closes it.
 */
export function CallScreen({ callId }: { callId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  // Padding from the insets hook so the Report pill and the self view clear the status bar / Dynamic Island in the full-screen modal.
  const insets = useSafeAreaInsets();
  const client = useClient();
  const { call, join } = useCall(callId);
  const [loaded, setLoaded] = useState(!!call);
  const [allowed, setAllowed] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [denied, setDenied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const [now, setNow] = useState(Date.now());

  /** This device stopped taking part (ended, declined, dropped the ring): leaving sends nothing more. */
  const done = useRef(false);
  const closing = useRef(false);
  const latest = useRef(call);
  latest.current = call;

  const media = useCallMedia(allowed ? join : null, {
    onLost: () => void end(),
    onFailed: () => {
      setFailed(true);
      void end();
    },
  });

  function close() {
    done.current = true;
    if (closing.current) return;
    closing.current = true;
    if (router.canGoBack()) router.back();
    else router.replace(routes.chats);
  }

  async function end() {
    done.current = true;
    media.stop();
    const { data } = await client.mutation(EndCallDocument, { input: { callId } }).toPromise();
    if (data) putCall(data.endCall.call);
  }

  // Leaving (back, a swipe, the app closing the screen) ends a call this device takes part in (CHA-120).
  useEffect(() => {
    setScreenCall(callId);
    return () => {
      setScreenCall(null);
      markCallLeft(callId);
      Vibration.cancel();
      const current = latest.current;
      if (done.current || !current || FINAL_STATUSES.has(current.status)) return;
      void client
        .mutation(EndCallDocument, { input: { callId } })
        .toPromise()
        .then(({ data }) => data && putCall(data.endCall.call));
    };
  }, [callId]);

  // Opened from the push or a link: the call may not be known here yet (CHA-118).
  useEffect(() => {
    if (call) return void setLoaded(true);
    void client
      .query(ActiveCallDocument, {}, { requestPolicy: 'network-only' })
      .toPromise()
      .then(({ data }) => {
        if (data?.activeCall.call?.id === callId) putCall(data.activeCall.call);
        setLoaded(true);
      });
  }, [callId]);

  const phase: Phase = !call
    ? loaded
      ? 'over'
      : 'loading'
    : FINAL_STATUSES.has(call.status)
      ? 'over'
      : call.status === CallStatus.RINGING
        ? call.outgoing
          ? 'ringing'
          : answering
            ? 'live'
            : 'incoming'
        : join || answering
          ? 'live'
          : 'elsewhere';

  // CHA-120: the caller is asked on the first start; the caller's join is already here (CHA-109).
  const outgoing = !!call?.outgoing;
  useEffect(() => {
    if (!outgoing || !join || allowed || denied) return;
    void askCallPermissions().then((granted) => {
      if (granted) return setAllowed(true);
      setDenied(true);
      void end();
    });
  }, [outgoing, !!join]);

  // CHA-111: answered on another of my devices; this one stops ringing.
  useEffect(() => {
    if (phase === 'elsewhere') close();
  }, [phase]);

  // CHA-110, CHA-118: vibrate while it rings for me, drop it after 30 s.
  const createdAt = call?.createdAt;
  useEffect(() => {
    if (phase !== 'incoming' || !createdAt) return;
    Vibration.vibrate(RING_PATTERN, true);
    const timer = setTimeout(close, Math.max(0, Date.parse(createdAt) + RING_MS - Date.now()));
    return () => {
      clearTimeout(timer);
      Vibration.cancel();
    };
  }, [phase, createdAt]);

  // A final call: camera off; the caller reads the outcome for 2 s, a callee's ring just closes.
  const answeredHere = !!join && !outgoing;
  useEffect(() => {
    if (phase !== 'over') return;
    media.stop();
    if (denied || reporting) return;
    if (!outgoing && !answeredHere && !failed) return close();
    const timer = setTimeout(close, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [phase, denied, !!reporting]);

  // CHA-113: keep-alive while ongoing; `false` means the call is already final.
  const ongoing = call?.status === CallStatus.ONGOING && !!join;
  useEffect(() => {
    if (!ongoing) return;
    const timer = setInterval(() => {
      void client
        .mutation(KeepCallAliveDocument, { input: { callId } })
        .toPromise()
        .then(({ data }) => {
          if (data?.keepCallAlive.ok === false) void end();
        });
    }, KEEP_ALIVE_MS);
    return () => clearInterval(timer);
  }, [ongoing, callId]);

  const answeredAt = call?.answeredAt;
  useEffect(() => {
    if (!ongoing || !answeredAt) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ongoing, answeredAt]);

  async function accept() {
    Vibration.cancel();
    setAnswering(true);
    if (!(await askCallPermissions())) {
      setAnswering(false);
      setDenied(true);
      return void end();
    }
    setAllowed(true);
    const { data } = await client.mutation(AnswerCallDocument, { input: { callId } }).toPromise();
    setAnswering(false);
    if (data) return putCall(data.answerCall.call, data.answerCall.call.join);
    setFailed(true);
    void end();
  }

  function decline() {
    done.current = true;
    Vibration.cancel();
    void client
      .mutation(DeclineCallDocument, { input: { callId } })
      .toPromise()
      .then(({ data }) => data && putCall(data.declineCall.call));
    close();
  }

  function hangUp() {
    void end();
    close();
  }

  /** CHA-115: camera and microphone stop and the call ends before the report flow opens. */
  function report() {
    if (!call) return;
    void end();
    setReporting({
      userId: call.outgoing ? call.calleeId : call.callerId,
      matchId: findConversation(call.conversationId)?.matchId ?? null,
      conversationId: call.conversationId,
      name: call.other?.firstName ?? '',
      context: ReportContext.CHAT,
    });
  }

  const name = call?.other?.firstName ?? '';
  const photo = call?.other?.photos[0]?.url;
  const status = call?.status;
  const outcome = failed
    ? t('calls.failed')
    : outgoing && status === CallStatus.DECLINED
      ? t('calls.declined')
      : outgoing && status === CallStatus.MISSED
        ? t('calls.missed')
        : t('calls.ended');

  const remote = media.remote;
  const showRemote = phase === 'live' && remote && !remote.muted;
  const showLocal = (phase === 'live' || phase === 'ringing') && media.local && media.cameraOn;
  const active = phase === 'live' || phase === 'ringing';

  return (
    <View className="flex-1 bg-plum-900">
      <StatusBar style="light" />
      <LinearGradient colors={GRADIENTS.call} style={StyleSheet.absoluteFill} pointerEvents="none" />
      {showRemote ? (
        <VideoTrack
          trackRef={{ participant: remote.participant, publication: remote.publication, source: Track.Source.Camera }}
          style={StyleSheet.absoluteFill}
          objectFit="cover"
          zOrder={0}
        />
      ) : null}

      <View className="flex-1" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View className="h-12 flex-row items-center justify-between px-4">
          {phase !== 'over' && phase !== 'loading' ? (
            <Pressable className="flex-row items-center gap-1.5 rounded-full bg-white/15 px-3 py-2 active:opacity-70" onPress={report} role="button">
              <Flag size={16} color={COLORS.white} />
              <Text className="text-sm font-semibold text-white">{t('calls.report')}</Text>
            </Pressable>
          ) : (
            <View />
          )}
          {ongoing && answeredAt ? (
            <Text className="overflow-hidden rounded-full bg-white/15 px-3 py-1 font-bold tabular-nums text-white">{clock(now - Date.parse(answeredAt))}</Text>
          ) : null}
        </View>

        {showRemote ? (
          <View className="flex-1" />
        ) : (
          <View className="flex-1 items-center justify-center gap-4 px-8">
            {phase === 'loading' ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <View className="rounded-full border-4 border-white" style={{ shadowColor: COLORS.black, shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 16 }, elevation: 12 }}>
                  <Avatar url={photo} size={152} />
                </View>
                <Text className="font-display text-4xl text-white">{name}</Text>
                {denied ? (
                  <View className="items-center gap-3">
                    <Text className="text-center text-lg font-semibold text-white">{t('calls.permission.title')}</Text>
                    <Text className="text-center text-white/80">{t('calls.permission.body')}</Text>
                    <Button variant="primary" onPress={() => void Linking.openSettings()}>
                      <Text>{t('common.openSettings')}</Text>
                    </Button>
                    <Button variant="ghost" onPress={close}>
                      <Text className="text-white">{t('common.close')}</Text>
                    </Button>
                  </View>
                ) : (
                  <Text className="text-center text-lg text-white/80">
                    {phase === 'incoming'
                      ? t('calls.incoming')
                      : phase === 'ringing'
                        ? t('calls.ringing')
                        : phase === 'over'
                          ? outcome
                          : ongoing && media.connected
                            ? ''
                            : t('calls.connecting')}
                  </Text>
                )}
              </>
            )}
          </View>
        )}

        {phase === 'incoming' ? (
          <View className="flex-row items-start justify-around px-10 pb-10">
            <View className="items-center gap-2">
              <RoundButton label={t('calls.decline')} onPress={decline} color={COLORS.pass} size={72}>
                <PhoneOff size={30} color={COLORS.white} />
              </RoundButton>
              <Text className="text-white">{t('calls.decline')}</Text>
            </View>
            <View className="items-center gap-2">
              <RoundButton label={t('calls.accept')} onPress={() => void accept()} color={COLORS.like} size={72}>
                <Phone size={30} color={COLORS.white} />
              </RoundButton>
              <Text className="text-white">{t('calls.accept')}</Text>
            </View>
          </View>
        ) : active ? (
          <View className="flex-row items-center justify-center gap-5 pb-8">
            <RoundButton label={media.micOn ? t('calls.micOff') : t('calls.micOn')} onPress={() => void media.toggleMic()}>
              {media.micOn ? <Mic size={26} color={COLORS.white} /> : <MicOff size={26} color={COLORS.white} />}
            </RoundButton>
            <RoundButton label={media.cameraOn ? t('calls.cameraOff') : t('calls.cameraOn')} onPress={() => void media.toggleCamera()}>
              {media.cameraOn ? <Video size={26} color={COLORS.white} /> : <VideoOff size={26} color={COLORS.white} />}
            </RoundButton>
            <RoundButton label={t('calls.flip')} onPress={() => void media.flip()}>
              <SwitchCamera size={26} color={COLORS.white} />
            </RoundButton>
            <RoundButton label={t('calls.end')} onPress={hangUp} color={COLORS.pass} size={68}>
              <PhoneOff size={28} color={COLORS.white} />
            </RoundButton>
          </View>
        ) : null}
      </View>

      {showLocal && media.local ? (
        <View className="absolute right-4 overflow-hidden rounded-lg border-2 border-white/40" style={{ top: insets.top + 56, width: 110, height: 160 }}>
          <VideoView videoTrack={media.local} style={{ flex: 1 }} objectFit="cover" mirror={media.front} zOrder={1} />
        </View>
      ) : null}

      <ReportSheet
        target={reporting}
        onClose={close}
        onReported={(target) => {
          memberBlocked(target);
          close();
        }}
      />
    </View>
  );
}
