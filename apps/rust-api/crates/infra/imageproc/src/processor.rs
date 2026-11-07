//! The `image` crate driver.

use std::io::Cursor;

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::metadata::Orientation;
use image::{ExtendedColorType, ImageDecoder, ImageFormat, ImageReader, Limits};

#[cfg(feature = "heic")]
mod heic;

use crate::{
    DEFAULT_QUALITY, Format, Image, ImageError, Info, MAX_INPUT_BYTES, MAX_INPUT_PIXELS, Options,
    Processor,
};

/// [`Processor`] on the `image` crate; it holds no state.
#[derive(Debug, Default, Clone, Copy)]
pub struct ImageRsProcessor;

impl ImageRsProcessor {
    pub fn new() -> Self {
        Self
    }
}

fn reader(src: &[u8]) -> Result<ImageReader<Cursor<&[u8]>>, ImageError> {
    if src.len() > MAX_INPUT_BYTES {
        return Err(ImageError::TooLarge);
    }
    let mut r = ImageReader::new(Cursor::new(src))
        .with_guessed_format()
        .map_err(|_| ImageError::Unsupported)?;
    if !matches!(
        r.format(),
        Some(ImageFormat::Jpeg | ImageFormat::Png | ImageFormat::WebP)
    ) {
        return Err(ImageError::Unsupported);
    }
    let mut limits = Limits::default();
    limits.max_alloc = Some(MAX_INPUT_PIXELS * 4);
    r.limits(limits);
    Ok(r)
}

/// ISO-BMFF `ftyp` box with a HEIC / HEIF brand (AVIF is not one of them).
fn is_heif(src: &[u8]) -> bool {
    const BRANDS: [&[u8]; 8] = [
        b"heic", b"heix", b"hevc", b"hevx", b"heim", b"heis", b"mif1", b"msf1",
    ];
    src.len() >= 12 && &src[4..8] == b"ftyp" && BRANDS.contains(&&src[8..12])
}

#[cfg(feature = "heic")]
fn decode_heif(src: &[u8]) -> Result<image::DynamicImage, ImageError> {
    if src.len() > MAX_INPUT_BYTES {
        return Err(ImageError::TooLarge);
    }
    heic::decode(src)
}

#[cfg(not(feature = "heic"))]
fn decode_heif(_src: &[u8]) -> Result<image::DynamicImage, ImageError> {
    Err(ImageError::Unsupported)
}

#[cfg(feature = "heic")]
fn probe_heif(src: &[u8]) -> Result<Info, ImageError> {
    if src.len() > MAX_INPUT_BYTES {
        return Err(ImageError::TooLarge);
    }
    let (width, height) = heic::dimensions(src)?;
    Ok(Info {
        content_type: "image/heic",
        width,
        height,
    })
}

#[cfg(not(feature = "heic"))]
fn probe_heif(_src: &[u8]) -> Result<Info, ImageError> {
    Err(ImageError::Unsupported)
}

fn content_type(f: ImageFormat) -> &'static str {
    match f {
        ImageFormat::Png => "image/png",
        ImageFormat::WebP => "image/webp",
        _ => "image/jpeg",
    }
}

impl Processor for ImageRsProcessor {
    fn probe(&self, src: &[u8]) -> Result<Info, ImageError> {
        if is_heif(src) {
            return probe_heif(src);
        }
        let r = reader(src)?;
        let format = r.format().unwrap_or(ImageFormat::Jpeg);
        let (width, height) = r.into_dimensions().map_err(|_| ImageError::Unsupported)?;
        Ok(Info {
            content_type: content_type(format),
            width,
            height,
        })
    }

    fn process(&self, src: &[u8], opts: &Options) -> Result<Image, ImageError> {
        let mut img = if is_heif(src) {
            // libheif applies the container's rotation itself.
            decode_heif(src)?
        } else {
            let r = reader(src)?;
            let mut decoder = r.into_decoder().map_err(|_| ImageError::Unsupported)?;
            let (w, h) = decoder.dimensions();
            if u64::from(w) * u64::from(h) > MAX_INPUT_PIXELS {
                return Err(ImageError::TooLarge);
            }
            let orientation = decoder.orientation().unwrap_or(Orientation::NoTransforms);
            let mut img =
                image::DynamicImage::from_decoder(decoder).map_err(|_| ImageError::Unsupported)?;
            img.apply_orientation(orientation);
            img
        };

        let (w, h) = (img.width(), img.height());
        let (mw, mh) = (
            if opts.max_width > 0 {
                opts.max_width
            } else {
                u32::MAX
            },
            if opts.max_height > 0 {
                opts.max_height
            } else {
                u32::MAX
            },
        );
        if w > mw || h > mh {
            img = img.resize(mw, mh, FilterType::Lanczos3);
        }
        if opts.blur_sigma > 0.0 {
            img = img.blur(opts.blur_sigma);
        }

        let quality = if (1..=100).contains(&opts.quality) {
            opts.quality
        } else {
            DEFAULT_QUALITY
        };
        let (width, height) = (img.width(), img.height());
        let mut out = Vec::new();
        let ct = match opts.format {
            Format::Jpeg => {
                // JPEG has no alpha: flatten to RGB8.
                let rgb = img.to_rgb8();
                JpegEncoder::new_with_quality(&mut out, quality)
                    .encode(rgb.as_raw(), width, height, ExtendedColorType::Rgb8)
                    .map_err(|e| ImageError::Encode(e.to_string()))?;
                "image/jpeg"
            }
            Format::Webp => {
                // Lossy, like the Go API (default quality 90).
                let rgba = img.to_rgba8();
                let enc = webp::Encoder::from_rgba(rgba.as_raw(), width, height);
                out.extend_from_slice(&enc.encode(f32::from(quality)));
                "image/webp"
            }
        };
        Ok(Image {
            data: out,
            content_type: ct,
            width,
            height,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: orientation 6 JPEG comes out rotated and without EXIF"]
    fn orientation_applied_and_exif_stripped() {}

    #[test]
    #[ignore = "test ticket: bounds keep the aspect ratio and never enlarge"]
    fn bounds_never_enlarge() {}

    #[test]
    #[ignore = "test ticket: HEIC and garbage bytes are Unsupported; oversize input is TooLarge"]
    fn refuses_unsupported_and_oversize() {}
}
