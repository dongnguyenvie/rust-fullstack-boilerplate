import { ignoreError } from '~/core/analytics/report-error';
import { ErrorCode } from '@repo/core';
import {
  activeCall,
  answerCall,
  conversation as fetchConversation,
  declineCall,
  endCall,
  joinCall,
  keepCallAlive,
  setVideoCalls as sendVideoCalls,
  startCall as ringCall,
} from '~/core/api/__generated__/member/chats/chats';
import {
  ChatCallChangedDataType,
  ChatCallStatus,
  type ChatCall,
  type ChatCallChangedData,
} from '~/core/api/__generated__/member/models';
import { reportError } from '~/core/analytics/report-error';
import { apiFailure, errorFailure, WebErrorCode, type ApiFailure } from '~/core/api/api-errors';
import {
  CALL_NOTICE_MS,
  type CallItem,
  type CallJoin,
  type CallNotice,
  type CallOther,
} from '../calls-types';
import { emitAppEvent } from '~/core/events/app-events';
import { storeToRefs } from 'pinia';
import { useCallsStore } from '../calls-store';

/** Who is on the other end, per conversation: a call carries only the id, the name and photo come from the conversation. */
const others = new Map<string, CallOther | null>();

/**
 * Video calls on this device (CHA-109..120): the call on screen (`session`,
 * shown by `CallsCallView`) and the call ringing for me (`incoming`, shown by
 * `CallsIncomingDialog`). `CallsListener`, mounted once in the app layout,
 * feeds it the `callChanged` realtime event and `activeCall`; the chat screens
 * start calls and flip the per-conversation switch (CHA-100) through it.
 * Actions resolve to an i18n key when they fail, for the caller to show.
 */
export function useCalls() {
  const { session, incoming, closeTimer } = storeToRefs(useCallsStore());

  function clearCloseTimer() {
    if (closeTimer.value) clearTimeout(closeTimer.value);
    closeTimer.value = null;
  }

  /** The other member of a call's conversation; the call shows without them until they load. */
  function loadOther(conversationId: string) {
    if (others.has(conversationId)) return;
    others.set(conversationId, null);
    void fetchConversation(conversationId)
      .then(({ conversation }) => {
        const other: CallOther = {
          firstName: conversation.other?.firstName ?? null,
          photos: conversation.other?.photos ?? [],
        };
        others.set(conversationId, other);
        if (incoming.value?.conversationId === conversationId) incoming.value = { ...incoming.value, other };
        if (session.value?.call.conversationId === conversationId) {
          session.value = { ...session.value, call: { ...session.value.call, other } };
        }
      })
      // Retried the next time a call of this conversation shows up.
      .catch(ignoreError('the other party is looked up again with the next call'));
  }

  /** A call from the API as the screens hold it, and its join apart. */
  function split(call: ChatCall): { item: CallItem; join: CallJoin | null } {
    const { join, ...rest } = call;
    loadOther(call.conversationId);
    return { item: { ...rest, other: others.get(call.conversationId) ?? null }, join: join ?? null };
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
      closeTimer.value = setTimeout(() => {
        if (session.value?.call.id === callId) close();
      }, CALL_NOTICE_MS);
    }
  }

  /** CHA-109: rings the other member; the caller's screen opens with its join. */
  async function start(conversationId: string): Promise<ApiFailure | null> {
    if (session.value && !session.value.notice) return apiFailure(ErrorCode.CALL_BUSY);
    try {
      const { item, join } = split((await ringCall(conversationId)).call);
      open(item, join);
      return null;
    } catch (error) {
      return errorFailure(error);
    }
  }

  /** CHA-111: the first device to answer wins; a call that stopped ringing just goes. */
  async function accept(): Promise<ApiFailure | null> {
    const call = incoming.value;
    if (!call) return null;
    incoming.value = null;
    try {
      const { item, join } = split((await answerCall(call.id)).call);
      if (item.status !== ChatCallStatus.ONGOING || !join) return apiFailure(WebErrorCode.CALL_ENDED);
      open(item, join);
      return null;
    } catch (error) {
      // Anything but a lost connection means it stopped ringing: `CALL_ENDED` is the client's code for that.
      return errorFailure(error).code === WebErrorCode.NETWORK
        ? apiFailure(WebErrorCode.NETWORK)
        : apiFailure(WebErrorCode.CALL_ENDED);
    }
  }

  async function decline() {
    const call = incoming.value;
    if (!call) return;
    incoming.value = null;
    await declineCall(call.id).catch(ignoreError('best effort: the call ends server-side anyway'));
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
    await endCall(current.call.id).catch(ignoreError('best effort: the call ends server-side anyway'));
  }

  /**
   * CHA-120: the tab is closing, so a normal request may never leave. A
   * keepalive request is the best effort left. Nothing more can be done from
   * an unloading page if it fails: the liveness check ends the call (CHA-113).
   */
  function endOnUnload() {
    const current = session.value;
    if (!current || current.notice) return;
    void endCall(current.call.id, { keepalive: true }).catch(
      ignoreError('best effort: the call ends server-side anyway'),
    );
  }

  /** A fresh provider token for the call on screen, e.g. when the first one expired before connecting. */
  async function rejoin(): Promise<CallJoin | null> {
    const current = session.value;
    if (!current) return null;
    try {
      const join = (await joinCall(current.call.id)).call.join ?? null;
      if (join && session.value?.call.id === current.call.id) session.value = { ...session.value, join };
      return join;
    } catch {
      // The join failed: the caller shows the error notice.
      return null;
    }
  }

  /** CHA-113: false once the call is final, which ends it here. */
  async function keepAlive() {
    const current = session.value;
    if (!current || current.notice) return;
    try {
      if ((await keepCallAlive(current.call.id)).ok === false) finish(current.call.id, 'ended');
    } catch {
      // A lost connection is judged by the provider connection (CHA-113); the next beat tries again.
    }
  }

  /** CHA-100: resolves to a failure when it did not work (`VIDEO_CALLS_UNCHANGED` unless the connection was lost). */
  async function setVideoCalls(conversationId: string, enabled: boolean): Promise<ApiFailure | null> {
    try {
      const { videoCalls } = await sendVideoCalls(conversationId, { enabled });
      emitAppEvent('chat.videoCalls', { conversationId, videoCalls });
      return null;
    } catch (error) {
      return errorFailure(error).code === WebErrorCode.NETWORK
        ? apiFailure(WebErrorCode.NETWORK)
        : apiFailure(WebErrorCode.VIDEO_CALLS_UNCHANGED);
    }
  }

  /** CHA-118: one `callChanged` realtime delivery. */
  function applyEvent(event: ChatCallChangedData) {
    if (event.type === ChatCallChangedDataType.SETTINGS_CHANGED) {
      if (event.videoCalls)
        emitAppEvent('chat.videoCalls', {
          conversationId: event.conversationId,
          videoCalls: event.videoCalls,
        });
      return;
    }
    const call = event.call ?? null;
    // Without the call (no longer visible to me) the conversation tells which one it was.
    const isIt = (item: CallItem | null | undefined) =>
      !!item && (call ? item.id === call.id : item.conversationId === event.conversationId);
    const onScreen = session.value && isIt(session.value.call) ? session.value : null;
    if (event.type === ChatCallChangedDataType.RINGING) {
      if (
        call &&
        !call.outgoing &&
        call.status === ChatCallStatus.RINGING &&
        session.value?.call.id !== call.id
      )
        incoming.value = split(call).item;
      return;
    }
    // Any other event means it stopped ringing: answered on another device, declined, cancelled, missed or ended.
    if (isIt(incoming.value)) incoming.value = null;
    if (!onScreen) return;
    switch (event.type) {
      case ChatCallChangedDataType.ACCEPTED:
        if (call) session.value = { ...onScreen, call: split(call).item };
        return;
      case ChatCallChangedDataType.DECLINED:
        return finish(onScreen.call.id, 'declined');
      case ChatCallChangedDataType.MISSED:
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
    let active: ChatCall | null;
    try {
      active = (await activeCall()).call ?? null;
    } catch (error) {
      // ENG-100: nothing on screen to mark stale; a lost connection resyncs on `online` / reconnect, anything else is reported.
      const failure = errorFailure(error);
      if (failure.code !== WebErrorCode.NETWORK) reportError(error, 'calls.sync');
      return;
    }
    const ringing = active && !active.outgoing && active.status === ChatCallStatus.RINGING ? active : null;
    if (incoming.value && incoming.value.id !== ringing?.id) incoming.value = null;
    if (ringing && session.value?.call.id !== ringing.id) incoming.value = split(ringing).item;
    const current = session.value;
    if (!watched || current?.call.id !== watched || current.notice) return;
    if (active?.id === watched) session.value = { ...current, call: split(active).item };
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
