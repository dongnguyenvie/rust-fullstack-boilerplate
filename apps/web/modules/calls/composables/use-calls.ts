import { ErrorCode } from '@repo/core';
import { print } from 'graphql';
import { getActiveClient, type Client } from 'villus';
import {
  ActiveCallDocument,
  AnswerCallDocument,
  CallEventType,
  CallStatus,
  DeclineCallDocument,
  EndCallDocument,
  JoinCallDocument,
  KeepCallAliveDocument,
  SetVideoCallsDocument,
  StartCallDocument,
  type ActiveCallQuery,
  type AnswerCallMutation,
  type CallChangedSubscription,
  type JoinCallMutation,
  type KeepCallAliveMutation,
  type SetVideoCallsMutation,
  type StartCallMutation,
} from '~/graphql';
import { reportError } from '~/core/analytics/report-error';
import { useApiConfig } from '~/core/graphql/composables/use-api-config';
import { apiFailure, operationFailure, WebErrorCode, type ApiFailure } from '~/core/graphql/graphql-errors';
import { deviceHeaders } from '~/core/session/device';
import { useSessionStore } from '~/core/session/session-store';
import { CALL_NOTICE_MS, type CallItem, type CallJoin, type CallNotice, type CallSession } from '../calls-types';
import { useChatInbox } from '~/modules/chat/composables/use-chat-inbox';

type CallEvent = CallChangedSubscription['callChanged'];

/** The pending "close the call screen" after a notice (CHA-119); one at a time. */
let closeTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Video calls on this device (CHA-109..120): the call on screen (`session`,
 * shown by `CallsCallView`) and the call ringing for me (`incoming`, shown by
 * `CallsIncomingDialog`). `CallsListener`, mounted once in the app layout,
 * feeds it `callChanged` and `activeCall`; the chat screens start calls and
 * flip the per-conversation switch (CHA-100) through it. Actions resolve to
 * an i18n key when they fail, for the caller to show.
 */
export function useCalls() {
  // The client installed by the graphql plugin; also usable from event callbacks.
  const client = getActiveClient() as Client;
  const inbox = useChatInbox();
  const { graphqlUrl } = useApiConfig();

  const session = useState<CallSession | null>('call-session', () => null);
  const incoming = useState<CallItem | null>('call-incoming', () => null);

  function clearCloseTimer() {
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = null;
  }

  function open(call: CallItem, join: CallJoin | null) {
    clearCloseTimer();
    session.value = { call, join, notice: null };
  }

  /** Closes the call screen at once. */
  function close() {
    clearCloseTimer();
    session.value = null;
  }

  /** The call on screen is over: say why, then close after 2 s (the permission message waits to be closed). */
  function finish(callId: string, notice: CallNotice) {
    const current = session.value;
    if (!current || current.call.id !== callId || current.notice) return;
    session.value = { ...current, notice };
    clearCloseTimer();
    if (notice !== 'permission') {
      closeTimer = setTimeout(() => {
        if (session.value?.call.id === callId) close();
      }, CALL_NOTICE_MS);
    }
  }

  /** CHA-109: rings the other member; the caller's screen opens with its join. */
  async function start(conversationId: string): Promise<ApiFailure | null> {
    if (session.value && !session.value.notice) return apiFailure(ErrorCode.CALL_BUSY);
    const { data, error } = await client.executeMutation<StartCallMutation>({
      query: StartCallDocument,
      variables: { input: { conversationId } },
    });
    if (error) return operationFailure(error);
    if (!data) return apiFailure(WebErrorCode.UNKNOWN);
    const { join, ...call } = data.startCall.call;
    open(call, join ?? null);
    return null;
  }

  /** CHA-111: the first device to answer wins; a call that stopped ringing just goes. */
  async function accept(): Promise<ApiFailure | null> {
    const call = incoming.value;
    if (!call) return null;
    incoming.value = null;
    const { data, error } = await client.executeMutation<AnswerCallMutation>({
      query: AnswerCallDocument,
      variables: { input: { callId: call.id } },
    });
    // Anything but a lost connection means it stopped ringing: `CALL_ENDED` is the client's code for that.
    if (error || !data) return error && operationFailure(error).code === WebErrorCode.NETWORK ? apiFailure(WebErrorCode.NETWORK) : apiFailure(WebErrorCode.CALL_ENDED);
    const { join, ...answered } = data.answerCall.call;
    if (answered.status !== CallStatus.ONGOING || !join) return apiFailure(WebErrorCode.CALL_ENDED);
    open(answered, join);
    return null;
  }

  async function decline() {
    const call = incoming.value;
    if (!call) return;
    incoming.value = null;
    await client.executeMutation({ query: DeclineCallDocument, variables: { input: { callId: call.id } } });
  }

  /**
   * CHA-112: hangs up the call on screen (a cancel while it rings). With a
   * notice the screen says why before it closes; without, it closes at once.
   * A screen already showing a notice just closes.
   */
  async function end(notice: CallNotice | null = null) {
    const current = session.value;
    if (!current) return;
    if (current.notice) {
      if (!notice) close();
      return;
    }
    if (notice) finish(current.call.id, notice);
    else close();
    await client.executeMutation({ query: EndCallDocument, variables: { input: { callId: current.call.id } } });
  }

  /**
   * CHA-120: the tab is closing, so a normal request may never leave. A
   * keepalive fetch with the token in hand is the best effort left.
   */
  function endOnUnload() {
    const current = session.value;
    if (!current || current.notice) return;
    const token = useSessionStore().accessToken;
    try {
      void fetch(graphqlUrl, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          ...deviceHeaders(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query: print(EndCallDocument), variables: { input: { callId: current.call.id } } }),
      });
    } catch {
      // Nothing more can be done from an unloading page; the liveness check ends it (CHA-113).
    }
  }

  /** A fresh provider token for the call on screen, e.g. when the first one expired before connecting. */
  async function rejoin(): Promise<CallJoin | null> {
    const current = session.value;
    if (!current) return null;
    const { data } = await client.executeMutation<JoinCallMutation>({ query: JoinCallDocument, variables: { input: { callId: current.call.id } } });
    const join = data?.joinCall.call.join ?? null;
    if (join && session.value?.call.id === current.call.id) session.value = { ...session.value, join };
    return join;
  }

  /** CHA-113: false once the call is final, which ends it here. */
  async function keepAlive() {
    const current = session.value;
    if (!current || current.notice) return;
    const { data } = await client.executeMutation<KeepCallAliveMutation>({
      query: KeepCallAliveDocument,
      variables: { input: { callId: current.call.id } },
    });
    if (data?.keepCallAlive.ok === false) finish(current.call.id, 'ended');
  }

  /** CHA-100: resolves to a failure when it did not work (`VIDEO_CALLS_UNCHANGED` unless the connection was lost). */
  async function setVideoCalls(conversationId: string, enabled: boolean): Promise<ApiFailure | null> {
    const { data, error } = await client.executeMutation<SetVideoCallsMutation>({
      query: SetVideoCallsDocument,
      variables: { input: { conversationId, enabled } },
    });
    if (error || !data) return error && operationFailure(error).code === WebErrorCode.NETWORK ? apiFailure(WebErrorCode.NETWORK) : apiFailure(WebErrorCode.VIDEO_CALLS_UNCHANGED);
    inbox.applyVideoCalls(conversationId, data.setVideoCalls.videoCalls);
    return null;
  }

  /** CHA-118: one `callChanged` delivery. */
  function applyEvent(event: CallEvent) {
    if (event.type === CallEventType.SETTINGS_CHANGED) {
      if (event.videoCalls) inbox.applyVideoCalls(event.conversationId, event.videoCalls);
      return;
    }
    const call = event.call ?? null;
    // Without the call (no longer visible to me) the conversation tells which one it was.
    const isIt = (item: CallItem | null | undefined) =>
      !!item && (call ? item.id === call.id : item.conversationId === event.conversationId);
    const onScreen = session.value && isIt(session.value.call) ? session.value : null;
    if (event.type === CallEventType.RINGING) {
      if (call && !call.outgoing && call.status === CallStatus.RINGING && session.value?.call.id !== call.id) incoming.value = call;
      return;
    }
    // Any other event means it stopped ringing: answered on another device, declined, cancelled, missed or ended.
    if (isIt(incoming.value)) incoming.value = null;
    if (!onScreen) return;
    switch (event.type) {
      case CallEventType.ACCEPTED:
        if (call) session.value = { ...onScreen, call };
        return;
      case CallEventType.DECLINED:
        return finish(onScreen.call.id, 'declined');
      case CallEventType.MISSED:
        return finish(onScreen.call.id, 'missed');
      default:
        return finish(onScreen.call.id, 'ended');
    }
  }

  /**
   * CHA-118: after mount, a reconnect or the tab coming back, no event is
   * assumed delivered: `activeCall` says whether a call still rings for me,
   * and whether the one on screen is still going.
   */
  async function sync() {
    const watched = session.value && !session.value.notice ? session.value.call.id : null;
    const { data, error } = await client.executeQuery<ActiveCallQuery>({ query: ActiveCallDocument, cachePolicy: 'network-only' });
    if (!data) {
      // ENG-100: nothing on screen to mark stale; a lost connection resyncs on `online` / reconnect, anything else is reported.
      const failure = operationFailure(error);
      if (failure.code !== WebErrorCode.NETWORK) reportError(error ?? failure, 'calls.sync');
      return;
    }
    const active = data.activeCall.call ?? null;
    const ringing = active && !active.outgoing && active.status === CallStatus.RINGING ? active : null;
    if (incoming.value && incoming.value.id !== ringing?.id) incoming.value = null;
    if (ringing && session.value?.call.id !== ringing.id) incoming.value = ringing;
    const current = session.value;
    if (!watched || current?.call.id !== watched || current.notice) return;
    if (active?.id === watched) session.value = { ...current, call: active };
    else finish(watched, 'ended');
  }

  return {
    session,
    incoming,
    start,
    accept,
    decline,
    end,
    endOnUnload,
    close,
    finish,
    rejoin,
    keepAlive,
    setVideoCalls,
    applyEvent,
    sync,
  };
}
