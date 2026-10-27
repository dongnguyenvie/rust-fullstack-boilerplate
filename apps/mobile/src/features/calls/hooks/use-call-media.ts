import { AudioSession } from '@livekit/react-native';
import {
  ConnectionState,
  createLocalTracks,
  DisconnectReason,
  LocalAudioTrack,
  LocalVideoTrack,
  Room,
  RoomEvent,
  Track,
  VideoPresets,
  type RemoteParticipant,
  type RemoteTrackPublication,
} from 'livekit-client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallJoin } from '../types';
import { ignoreError, reportError } from '@/core/observability';

/** CHA-113: a provider connection down for longer than this ends the call. */
const LOST_MS = 20_000;

/** CHA-107: up to 720p, front camera first. */
const VIDEO = { facingMode: 'user' as const, resolution: VideoPresets.h720.resolution };

/** The other member's camera, for `VideoTrack`; `muted` while they turned it off. */
export type RemoteVideo = {
  participant: RemoteParticipant;
  publication: RemoteTrackPublication;
  muted: boolean;
};

/**
 * Camera, microphone and the provider room for one call (CHA-104..107). Starts once
 * `join` is given: LiveKit connects and publishes camera and microphone; the stub
 * (CHA-106) only opens the local camera. `onLost` fires when the room stays down for
 * 20 s or drops for good, `onFailed` when it never connected or the camera could not open.
 */
export function useCallMedia(
  join: CallJoin | null,
  { onLost, onFailed }: { onLost: () => void; onFailed: () => void },
) {
  const [local, setLocal] = useState<LocalVideoTrack | null>(null);
  const [remote, setRemote] = useState<RemoteVideo | null>(null);
  const [connected, setConnected] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [front, setFront] = useState(true);

  const room = useRef<Room | null>(null);
  const stubTracks = useRef<{ video: LocalVideoTrack | null; audio: LocalAudioTrack | null }>({
    video: null,
    audio: null,
  });
  const stopped = useRef(false);
  const lostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handlers = useRef({ onLost, onFailed });
  handlers.current = { onLost, onFailed };

  const clearLost = () => {
    if (lostTimer.current) clearTimeout(lostTimer.current);
    lostTimer.current = null;
  };

  /** Camera and microphone off, room left; safe to call twice (Report stops them before the sheet, CHA-115). */
  const stop = useCallback(() => {
    if (stopped.current) return;
    stopped.current = true;
    clearLost();
    const current = room.current;
    room.current = null;
    if (current) void current.disconnect().catch(ignoreError('room already closed'));
    stubTracks.current.video?.stop();
    stubTracks.current.audio?.stop();
    stubTracks.current = { video: null, audio: null };
    setLocal(null);
    setRemote(null);
    setConnected(false);
    void AudioSession.stopAudioSession().catch(ignoreError('audio session already stopped'));
  }, []);

  const token = join?.token ?? null;
  useEffect(() => {
    if (!join) return;
    stopped.current = false;
    let live = true;
    void AudioSession.startAudioSession().catch((e) => reportError(e, 'calls.audioSession'));

    if (join.provider === 'stub' || !join.url) {
      // CHA-106: no provider room, only my own camera.
      createLocalTracks({ audio: true, video: VIDEO }).then(
        (tracks) => {
          if (!live) return tracks.forEach((track) => track.stop());
          const video =
            tracks.find((track): track is LocalVideoTrack => track instanceof LocalVideoTrack) ?? null;
          const audio =
            tracks.find((track): track is LocalAudioTrack => track instanceof LocalAudioTrack) ?? null;
          stubTracks.current = { video, audio };
          setLocal(video);
          setConnected(true);
        },
        () => live && handlers.current.onFailed(),
      );
    } else {
      const lk = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: VIDEO,
        publishDefaults: { simulcast: true },
      });
      room.current = lk;
      const refreshRemote = () => {
        const participant = [...lk.remoteParticipants.values()][0];
        const publication = participant?.getTrackPublication(Track.Source.Camera);
        setRemote(
          participant && publication?.videoTrack
            ? { participant, publication, muted: publication.isMuted }
            : null,
        );
      };
      const refreshLocal = () =>
        setLocal(lk.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack ?? null);
      lk.on(RoomEvent.TrackSubscribed, refreshRemote)
        .on(RoomEvent.TrackUnsubscribed, refreshRemote)
        .on(RoomEvent.TrackMuted, refreshRemote)
        .on(RoomEvent.TrackUnmuted, refreshRemote)
        .on(RoomEvent.ParticipantDisconnected, refreshRemote)
        .on(RoomEvent.LocalTrackPublished, refreshLocal)
        .on(RoomEvent.LocalTrackUnpublished, refreshLocal)
        .on(RoomEvent.ConnectionStateChanged, (next) => {
          if (next === ConnectionState.Connected) {
            clearLost();
            setConnected(true);
          } else if (next === ConnectionState.Reconnecting || next === ConnectionState.SignalReconnecting) {
            lostTimer.current ??= setTimeout(() => live && handlers.current.onLost(), LOST_MS);
          }
        })
        .on(RoomEvent.Disconnected, (reason) => {
          if (live && !stopped.current && reason !== DisconnectReason.CLIENT_INITIATED)
            handlers.current.onLost();
        });
      lk.connect(join.url, join.token)
        .then(() => lk.localParticipant.enableCameraAndMicrophone())
        .then(
          () => {
            if (!live) return;
            refreshLocal();
            refreshRemote();
          },
          () => live && !stopped.current && handlers.current.onFailed(),
        );
    }

    return () => {
      live = false;
      stop();
    };
  }, [token]);

  const toggleMic = useCallback(async () => {
    const next = !micOn;
    setMicOn(next);
    if (room.current)
      await room.current.localParticipant
        .setMicrophoneEnabled(next)
        .catch((e) => reportError(e, 'calls.microphone'));
    else if (stubTracks.current.audio)
      await (next ? stubTracks.current.audio.unmute() : stubTracks.current.audio.mute()).catch((e) =>
        reportError(e, 'calls.microphone'),
      );
  }, [micOn]);

  const toggleCamera = useCallback(async () => {
    const next = !cameraOn;
    setCameraOn(next);
    if (room.current)
      await room.current.localParticipant.setCameraEnabled(next).catch((e) => reportError(e, 'calls.camera'));
    else if (stubTracks.current.video)
      await (next ? stubTracks.current.video.unmute() : stubTracks.current.video.mute()).catch((e) =>
        reportError(e, 'calls.camera'),
      );
  }, [cameraOn]);

  /** Front or back camera (CHA-119, mobile only). */
  const flip = useCallback(async () => {
    const track =
      room.current?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack ??
      stubTracks.current.video;
    if (!track) return;
    const next = !front;
    await track.restartTrack({ ...VIDEO, facingMode: next ? 'user' : 'environment' }).then(
      () => setFront(next),
      () => undefined,
    );
  }, [front]);

  return { local, remote, connected, micOn, cameraOn, front, toggleMic, toggleCamera, flip, stop };
}
