import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { LocalImage } from '@/features/photos';

/** CHA-7: the API keeps the longer edge at 1600 px; the app resizes before upload. */
const LONG_EDGE_PX = 1600;
const JPEG_QUALITY = 0.8;

/** One image from the library; null when cancelled. */
export async function pickChatPhoto(): Promise<LocalImage | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  if (result.canceled || !result.assets[0]) return null;
  const { uri, width, height } = result.assets[0];
  return { uri, width, height };
}

/** Resizes to 1600 px on the long edge (never up) and re-encodes as JPEG 0.8, which drops EXIF and GPS (CHA-7). */
export async function prepareChatPhoto(image: LocalImage): Promise<LocalImage> {
  const context = ImageManipulator.manipulate(image.uri);
  if (Math.max(image.width, image.height) > LONG_EDGE_PX) {
    context.resize(image.width >= image.height ? { width: LONG_EDGE_PX } : { height: LONG_EDGE_PX });
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}
