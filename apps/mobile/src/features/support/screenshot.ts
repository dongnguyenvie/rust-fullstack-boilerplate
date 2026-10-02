import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { LocalImage } from '@/features/photos';

/** APP-20b: the API takes up to 5 MB; 1600 px JPEG 0.8 stays well under and keeps text readable. */
const LONG_EDGE_PX = 1600;
const JPEG_QUALITY = 0.8;
export const SCREENSHOT_MAX_BYTES = 5 * 1024 * 1024;
export const SCREENSHOT_CONTENT_TYPE = 'image/jpeg';

/** One image from the library, resized and re-encoded as JPEG (drops EXIF); null when cancelled. */
export async function pickScreenshot(): Promise<LocalImage | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > LONG_EDGE_PX) {
    context.resize(asset.width >= asset.height ? { width: LONG_EDGE_PX } : { height: LONG_EDGE_PX });
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}
