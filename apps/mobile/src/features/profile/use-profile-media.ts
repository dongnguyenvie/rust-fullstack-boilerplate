import { PROFILE_VIDEO_LIMITS } from '@repo/core';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { useClient, useQuery, type CombinedError } from 'urql';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
import { putWithProgress, readFile } from '@/features/photos';
import type { MySpotifyFieldsFragment } from '@/graphql/graphql';
import {
  ConfirmVideoUploadMutation,
  ConnectSpotifyMutation,
  CreateVideoUploadMutation,
  DeleteVideoMutation,
  DisconnectSpotifyMutation,
  MyConnectedAccountsQuery,
  MyVideoQuery,
  SetSpotifyAnthemMutation,
} from './profile-media.graphql';
import { reportError } from '@/lib/observability';

const codeOf = (error: CombinedError | undefined) => readApiError(error).code;

class MediaError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

const EXTENSION_TYPES: Record<string, string> = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };

/** The picker's MIME type, or one guessed from the file extension. */
function videoContentType(asset: ImagePicker.ImagePickerAsset): string | null {
  if (asset.mimeType) return asset.mimeType;
  const extension = (asset.fileName ?? asset.uri).split('?')[0]?.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_TYPES[extension] ?? null;
}

export type VideoUploadState = { progress: number } | null;

/**
 * PRO-150..154: the member's video and its upload flow. Upload and delete act at once (not part
 * of the Edit profile Save): pick (≤ 15 s) → local checks → `createVideoUpload` → PUT with
 * progress → `confirmVideoUpload`, which replaces the previous clip.
 */
export function useProfileVideo() {
  const client = useClient();
  const [{ data, fetching }] = useQuery({ query: MyVideoQuery, requestPolicy: 'cache-and-network' });
  const [upload, setUpload] = useState<VideoUploadState>(null);
  const [removing, setRemoving] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const reload = useCallback(() => client.query(MyVideoQuery, {}, { requestPolicy: 'network-only' }).toPromise(), [client]);

  async function send(asset: ImagePicker.ImagePickerAsset) {
    const contentType = videoContentType(asset);
    if (!contentType || !(PROFILE_VIDEO_LIMITS.contentTypes as readonly string[]).includes(contentType)) throw new MediaError('VIDEO_TYPE');
    const durationMs = Math.round(asset.duration ?? 0);
    if (durationMs <= 0) throw new MediaError('VIDEO_INVALID');
    if (durationMs > PROFILE_VIDEO_LIMITS.maxDurationMs) throw new MediaError('VIDEO_TOO_LONG');
    if (asset.fileSize && asset.fileSize > PROFILE_VIDEO_LIMITS.maxBytes) throw new MediaError('VIDEO_TOO_LARGE');
    setUpload({ progress: 0 });
    const body = await readFile(asset.uri);
    if (body.size > PROFILE_VIDEO_LIMITS.maxBytes) throw new MediaError('VIDEO_TOO_LARGE');
    const created = await client.mutation(CreateVideoUploadMutation, { input: { contentType, sizeBytes: body.size, durationMs } }).toPromise();
    if (!created.data) throw new MediaError(codeOf(created.error));
    const { uploadId, uploadUrl } = created.data.createVideoUpload.data;
    await putWithProgress(uploadUrl, body, contentType, (progress) => setUpload({ progress })).catch(() => {
      throw new MediaError('NETWORK');
    });
    const confirmed = await client
      .mutation(ConfirmVideoUploadMutation, { input: { uploadId, durationMs, width: asset.width, height: asset.height } })
      .toPromise();
    if (!confirmed.data) throw new MediaError(codeOf(confirmed.error));
    await reload();
  }

  /** Opens the library limited to 15 s (PRO-154: the app records nothing) and uploads the clip. */
  async function pickAndUpload() {
    setErrorCode(null);
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        videoMaxDuration: PROFILE_VIDEO_LIMITS.maxDurationMs / 1000,
        allowsEditing: true,
        quality: 1,
      });
    } catch (e) {
      reportError(e, 'profile.video.picker');
      setErrorCode('UNKNOWN');
      return;
    }
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    try {
      await send(asset);
    } catch (error) {
      setErrorCode(error instanceof MediaError ? error.code : 'UNKNOWN');
    } finally {
      setUpload(null);
    }
  }

  async function remove() {
    setErrorCode(null);
    setRemoving(true);
    const result = await client.mutation(DeleteVideoMutation, {}).toPromise();
    if (result.error) setErrorCode(codeOf(result.error));
    await reload();
    setRemoving(false);
  }

  return {
    video: data?.myVideo.data ?? null,
    loading: fetching && !data,
    upload,
    removing,
    errorCode,
    pickAndUpload,
    remove,
  };
}

/** Where the API sends the auth session back (PRO-160). */
const SPOTIFY_RETURN_URL = 'heartflint://spotify';

export type SpotifyConnectResult = 'connected' | 'denied' | 'failed' | 'cancelled';

/** PRO-160..165: the connected Spotify account, connect / disconnect and the anthem. */
export function useSpotify() {
  const client = useClient();
  const [{ data, fetching }] = useQuery({ query: MyConnectedAccountsQuery, requestPolicy: 'cache-and-network' });
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const reload = useCallback(
    () => client.query(MyConnectedAccountsQuery, {}, { requestPolicy: 'network-only' }).toPromise(),
    [client],
  );

  /** Opens Spotify's consent page in an auth session; the result comes back on `heartflint://spotify?result=`. */
  async function connect(): Promise<SpotifyConnectResult> {
    setErrorCode(null);
    setPending(true);
    try {
      const started = await client.mutation(ConnectSpotifyMutation, { input: { client: 'MOBILE' } }).toPromise();
      if (!started.data) {
        setErrorCode(codeOf(started.error));
        return 'failed';
      }
      const session = await WebBrowser.openAuthSessionAsync(started.data.connectSpotify.url, SPOTIFY_RETURN_URL);
      if (session.type !== 'success') return 'cancelled';
      const match = /[?&]result=([a-z]+)/.exec(session.url);
      const result = match?.[1];
      await reload();
      return result === 'connected' || result === 'denied' ? result : 'failed';
    } catch (e) {
      reportError(e, 'profile.spotify.connect');
      return 'failed';
    } finally {
      setPending(false);
    }
  }

  async function disconnect(): Promise<Result> {
    setErrorCode(null);
    setPending(true);
    try {
      const result = await client.mutation(DisconnectSpotifyMutation, {}).toPromise();
      const error = result.error && readApiError(result.error);
      if (error) setErrorCode(error.code);
      await reload();
      return error ? fail(error) : ok();
    } finally {
      setPending(false);
    }
  }

  /** PRO-162: `null` clears the anthem. */
  async function setAnthem(trackId: string | null): Promise<Result> {
    setErrorCode(null);
    setPending(true);
    try {
      const result = await client.mutation(SetSpotifyAnthemMutation, { input: { trackId } }).toPromise();
      const error = result.error && readApiError(result.error);
      if (error) setErrorCode(error.code);
      await reload();
      return error ? fail(error) : ok();
    } finally {
      setPending(false);
    }
  }

  const spotify: MySpotifyFieldsFragment | null = data?.myConnectedAccounts.spotify ?? null;
  return { spotify, loading: fetching && !data, pending, errorCode, connect, disconnect, setAnthem };
}
