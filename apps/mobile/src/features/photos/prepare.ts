import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** Long edge after resizing; PRO-21 allows up to 1600 px, the app sends 1080 px. */
const LONG_EDGE_PX = 1080;
const JPEG_QUALITY = 0.8;
/** PRO-21: the API refuses a shortest side below this. */
export const PHOTO_MIN_SIDE_PX = 320;

export type PhotoSource = 'library' | 'camera';

/** Picked or prepared image: a local file uri and its pixel size. */
export type LocalImage = { uri: string; width: number; height: number };

/** `permission` when the camera was denied (the caller offers the OS settings); empty when cancelled. */
export type PickResult = { images: LocalImage[] } | { permission: 'denied' };

/** Opens the library (multi-select up to `limit`) or the camera. */
export async function pickPhotos(source: PhotoSource, limit: number): Promise<PickResult> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { permission: 'denied' };
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: limit > 1, selectionLimit: limit });
  }
  if (result.canceled) return { images: [] };
  return { images: result.assets.slice(0, limit).map((a) => ({ uri: a.uri, width: a.width, height: a.height })) };
}

/**
 * Resizes to 1080 px on the long edge (never up) and re-encodes as JPEG 0.8. Re-encoding
 * drops EXIF, GPS included (PRO-21).
 */
export async function preparePhoto(image: LocalImage): Promise<LocalImage> {
  const context = ImageManipulator.manipulate(image.uri);
  if (Math.max(image.width, image.height) > LONG_EDGE_PX) {
    context.resize(image.width >= image.height ? { width: LONG_EDGE_PX } : { height: LONG_EDGE_PX });
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}
