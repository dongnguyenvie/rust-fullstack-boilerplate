import { Camera } from 'expo-camera';

/** CHA-120: camera and microphone, asked on the first start or accept. */
export async function askCallPermissions(): Promise<boolean> {
  const camera = await Camera.requestCameraPermissionsAsync().catch(() => null);
  if (!camera?.granted) return false;
  const microphone = await Camera.requestMicrophonePermissionsAsync().catch(() => null);
  return !!microphone?.granted;
}
