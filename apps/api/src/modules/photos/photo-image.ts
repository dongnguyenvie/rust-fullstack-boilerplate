import decodeHeic from 'heic-decode';
import sharp, { type Sharp } from 'sharp';

/**
 * Image helpers for stored photo originals (profile and chat), used by the
 * moderation screening job before it screens:
 *
 * - `normalizeOriginal`: HEIC becomes JPEG, the EXIF orientation is applied,
 *   and every metadata block (EXIF with GPS, XMP, IPTC) is dropped. sharp's
 *   prebuilt binary cannot decode HEVC, so HEIC goes through `heic-decode`.
 * - `dHash` / `hammingDistance`: the perceptual hash for the re-upload check (MOD-9).
 */

export interface NormalizedImage {
  bytes: Buffer;
  contentType: string;
  width: number;
  height: number;
  /** False when the original was already clean and needs no rewrite. */
  changed: boolean;
}

const HEIC_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'];

/** ISO-BMFF `ftyp` box with a HEIF brand (an AVIF file says `avif` and sharp decodes it). */
export function isHeic(bytes: Buffer): boolean {
  if (bytes.length < 12 || bytes.toString('latin1', 4, 8) !== 'ftyp') return false;
  return HEIC_BRANDS.includes(bytes.toString('latin1', 8, 12));
}

/** Opens any accepted upload (JPEG, PNG, WebP, HEIC) as a sharp pipeline. */
export async function openImage(bytes: Buffer): Promise<Sharp> {
  if (!isHeic(bytes)) return sharp(bytes, { failOn: 'error' });
  const { width, height, data } = await decodeHeic({ buffer: bytes });
  return sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
    raw: { width, height, channels: 4 },
  });
}

export async function normalizeOriginal(bytes: Buffer): Promise<NormalizedImage> {
  const heic = isHeic(bytes);
  if (!heic) {
    const meta = await sharp(bytes).metadata();
    const clean = !meta.exif && !meta.xmp && !meta.iptc && (meta.orientation ?? 1) === 1;
    if (clean && meta.width && meta.height) {
      return {
        bytes,
        contentType: `image/${meta.format}`,
        width: meta.width,
        height: meta.height,
        changed: false,
      };
    }
    // sharp writes no metadata unless asked, so a re-encode in the same format strips it.
    const image = sharp(bytes).rotate();
    const out =
      meta.format === 'png'
        ? await image.png().toBuffer({ resolveWithObject: true })
        : meta.format === 'webp'
          ? await image.webp({ quality: 90 }).toBuffer({ resolveWithObject: true })
          : await image.jpeg({ quality: 90, mozjpeg: true }).toBuffer({ resolveWithObject: true });
    const format = out.info.format === 'jpg' ? 'jpeg' : out.info.format;
    return {
      bytes: out.data,
      contentType: `image/${format}`,
      width: out.info.width,
      height: out.info.height,
      changed: true,
    };
  }
  // libheif applies the HEIF rotation itself and returns plain pixels.
  const image = await openImage(bytes);
  const out = await image.jpeg({ quality: 90, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  return {
    bytes: out.data,
    contentType: 'image/jpeg',
    width: out.info.width,
    height: out.info.height,
    changed: true,
  };
}

/** EXIF-free JPEG of at most `maxSide` px, for a screening provider (MOD-29). */
export async function screeningJpeg(bytes: Buffer, maxSide: number): Promise<Buffer> {
  const image = await openImage(bytes);
  return image
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
}

/**
 * 64-bit difference hash: grayscale 9×8, one bit per horizontally adjacent
 * pair. Survives re-encoding, resizing and small crops; 16 hex chars.
 */
export async function dHash(bytes: Buffer): Promise<string> {
  const image = await openImage(bytes);
  const pixels = await image.rotate().grayscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let hash = 0n;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      hash = (hash << 1n) | ((pixels[y * 9 + x] ?? 0) > (pixels[y * 9 + x + 1] ?? 0) ? 1n : 0n);
    }
  }
  return hash.toString(16).padStart(16, '0');
}

/** Differing bits between two `dHash` values. */
export function hammingDistance(a: string, b: string): number {
  let diff = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let count = 0;
  while (diff) {
    count += Number(diff & 1n);
    diff >>= 1n;
  }
  return count;
}
