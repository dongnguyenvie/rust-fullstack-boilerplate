import { Camera } from 'expo-camera';
import { reportError } from '@/core/observability';

/** CHA-120: camera and microphone, asked on the first start or accept. */
export async function askCallPermissions(): Promise<boolean> {
  const camera = await Camera.requestCameraPermissionsAsync().catch((e) => {
    reportError(e, 'calls.permissions');
    return null;
  });
  if (!camera?.granted) return false;
  const microphone = await Camera.requestMicrophonePermissionsAsync().catch((e) => {
    reportError(e, 'calls.permissions');
    return null;
  });
  return !!microphone?.granted;
}
