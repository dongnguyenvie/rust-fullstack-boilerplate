// Package imageproc processes uploaded photos (photos module): HEIC to JPEG, metadata strip,
// resize, blur copies. Interface only; the implementation (driver) is chosen in HF-3.1.
package imageproc

import (
	"context"
	"io"
)

// Format is an output image format.
type Format string

// Formats.
const (
	FormatJPEG Format = "jpeg"
	FormatWebP Format = "webp"
)

// Options describe one output of Process.
type Options struct {
	Format Format
	// Quality is 1..100 (0 = the driver default).
	Quality int
	// MaxWidth and MaxHeight bound the output, keeping the aspect ratio (0 = no bound).
	MaxWidth  int
	MaxHeight int
	// BlurSigma > 0 blurs the output (the blurred copies of PRO / photos).
	BlurSigma float64
}

// Image is a processed image.
type Image struct {
	Data        []byte
	ContentType string
	Width       int
	Height      int
}

// Info is what Probe reads without decoding the whole image.
type Info struct {
	ContentType string
	Width       int
	Height      int
}

// Processor decodes any supported input (JPEG, PNG, WebP, HEIC / HEIF) and writes outputs with
// all metadata (EXIF, GPS, XMP) stripped and the orientation applied.
type Processor interface {
	Probe(ctx context.Context, src io.Reader) (Info, error)
	Process(ctx context.Context, src io.Reader, opts Options) (Image, error)
}
