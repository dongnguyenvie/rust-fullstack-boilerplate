// Package goimage is the pure-Go image processor (BP-3.1): the stdlib JPEG / PNG decoders,
// WebP and HEIC through WASM builds of libwebp and a HEIC decoder (gen2brain, run by wazero, no
// cgo), orientation, resize and blur by disintegration/imaging. Encoders write no metadata, so
// every output is free of EXIF (GPS included), XMP and IPTC.
package goimage

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	_ "image/png" // registers the PNG decoder
	"io"

	"github.com/disintegration/imaging"
	"github.com/gen2brain/heic"
	"github.com/gen2brain/webp"

	"api/component/imageproc"
)

// Limits of an input: larger files or pictures are refused before a full decode (a decompression
// bomb stays a few bytes on disk).
const (
	MaxInputBytes  = 64 << 20
	MaxInputPixels = 100_000_000
	defaultQuality = 90
)

// ErrUnsupported is returned for an input that is not JPEG, PNG, WebP or HEIC / HEIF.
var ErrUnsupported = errors.New("imageproc: unsupported image")

// ErrTooLarge is returned for an input over MaxInputBytes or MaxInputPixels.
var ErrTooLarge = errors.New("imageproc: image too large")

// heifBrands are the ISO-BMFF `ftyp` brands of HEIC / HEIF stills (AVIF is not one of them).
var heifBrands = map[string]bool{
	"heic": true, "heix": true, "hevc": true, "hevx": true, "heim": true, "heis": true, "mif1": true, "msf1": true,
}

// Processor implements imageproc.Processor.
type Processor struct{}

// New returns the processor; it holds no state.
func New() *Processor { return &Processor{} }

var _ imageproc.Processor = (*Processor)(nil)

// Probe reads the format and the stored dimensions (before orientation).
func (p *Processor) Probe(ctx context.Context, src io.Reader) (imageproc.Info, error) {
	data, err := readAll(ctx, src)
	if err != nil {
		return imageproc.Info{}, err
	}
	cfg, format, err := decodeConfig(data)
	if err != nil {
		return imageproc.Info{}, err
	}
	return imageproc.Info{ContentType: contentType(format), Width: cfg.Width, Height: cfg.Height}, nil
}

// Process decodes src, applies the EXIF orientation, bounds and blurs it as asked, and encodes it.
func (p *Processor) Process(ctx context.Context, src io.Reader, opts imageproc.Options) (imageproc.Image, error) {
	data, err := readAll(ctx, src)
	if err != nil {
		return imageproc.Image{}, err
	}
	cfg, format, err := decodeConfig(data)
	if err != nil {
		return imageproc.Image{}, err
	}
	if cfg.Width*cfg.Height > MaxInputPixels {
		return imageproc.Image{}, ErrTooLarge
	}
	var img image.Image
	if format == "heic" {
		// The HEIF decoder applies the container's rotation itself.
		img, err = heic.Decode(bytes.NewReader(data))
	} else {
		img, err = imaging.Decode(bytes.NewReader(data), imaging.AutoOrientation(true))
	}
	if err != nil {
		return imageproc.Image{}, fmt.Errorf("%w: %w", ErrUnsupported, err)
	}
	if err := ctx.Err(); err != nil {
		return imageproc.Image{}, err
	}

	img = bound(img, opts.MaxWidth, opts.MaxHeight)
	if opts.BlurSigma > 0 {
		img = imaging.Blur(img, opts.BlurSigma)
	}
	if err := ctx.Err(); err != nil {
		return imageproc.Image{}, err
	}

	quality := opts.Quality
	if quality <= 0 || quality > 100 {
		quality = defaultQuality
	}
	var out bytes.Buffer
	var ct string
	switch opts.Format {
	case imageproc.FormatWebP:
		err, ct = webp.Encode(&out, img, webp.Options{Quality: quality, Method: webp.DefaultMethod}), "image/webp"
	case imageproc.FormatJPEG, "":
		err, ct = jpeg.Encode(&out, img, &jpeg.Options{Quality: quality}), "image/jpeg"
	default:
		return imageproc.Image{}, fmt.Errorf("imageproc: unknown output format %q", opts.Format)
	}
	if err != nil {
		return imageproc.Image{}, fmt.Errorf("imageproc: encode: %w", err)
	}
	b := img.Bounds()
	return imageproc.Image{Data: out.Bytes(), ContentType: ct, Width: b.Dx(), Height: b.Dy()}, nil
}

// bound scales img down to fit maxW × maxH (0 = no bound on that side), keeping the aspect ratio;
// it never enlarges.
func bound(img image.Image, maxW, maxH int) image.Image {
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	switch {
	case maxW > 0 && maxH > 0 && (w > maxW || h > maxH):
		return imaging.Fit(img, maxW, maxH, imaging.Lanczos)
	case maxW > 0 && maxH <= 0 && w > maxW:
		return imaging.Resize(img, maxW, 0, imaging.Lanczos)
	case maxH > 0 && maxW <= 0 && h > maxH:
		return imaging.Resize(img, 0, maxH, imaging.Lanczos)
	}
	return img
}

func decodeConfig(data []byte) (image.Config, string, error) {
	if isHEIF(data) {
		cfg, err := heic.DecodeConfig(bytes.NewReader(data))
		if err != nil {
			return image.Config{}, "", fmt.Errorf("%w: %w", ErrUnsupported, err)
		}
		return cfg, "heic", nil
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (format != "jpeg" && format != "png" && format != "webp") {
		return image.Config{}, "", ErrUnsupported
	}
	return cfg, format, nil
}

// isHEIF reports an ISO-BMFF `ftyp` box with a HEIF brand.
func isHEIF(data []byte) bool {
	return len(data) >= 12 && string(data[4:8]) == "ftyp" && heifBrands[string(data[8:12])]
}

func contentType(format string) string { return "image/" + format }

func readAll(ctx context.Context, src io.Reader) ([]byte, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	data, err := io.ReadAll(io.LimitReader(src, MaxInputBytes+1))
	if err != nil {
		return nil, fmt.Errorf("imageproc: read: %w", err)
	}
	if len(data) > MaxInputBytes {
		return nil, ErrTooLarge
	}
	return data, nil
}
