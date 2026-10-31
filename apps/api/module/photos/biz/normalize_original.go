package biz

import (
	"bytes"
	"context"

	"api/component/imageproc"
)

// NormalizedImage is an original rewritten for storage and screening.
type NormalizedImage struct {
	Data        []byte
	ContentType string
	Width       int
	Height      int
}

// originalQuality is the JPEG / WebP quality of a rewritten original.
const originalQuality = 90

// NormalizeOriginal rewrites a stored original (profile or chat photo) before moderation screens
// it: HEIC becomes JPEG, the EXIF orientation is applied and every metadata block (EXIF with GPS,
// XMP, IPTC) is dropped. WebP stays WebP; JPEG and PNG become JPEG.
type NormalizeOriginal struct{ d Deps }

// NewNormalizeOriginal returns the use case.
func NewNormalizeOriginal(d Deps) *NormalizeOriginal { return &NormalizeOriginal{d: d} }

// Run rewrites data.
func (u *NormalizeOriginal) Run(ctx context.Context, data []byte) (NormalizedImage, error) {
	info, err := u.d.Images.Probe(ctx, bytes.NewReader(data))
	if err != nil {
		return NormalizedImage{}, err
	}
	format := imageproc.FormatJPEG
	if info.ContentType == "image/webp" {
		format = imageproc.FormatWebP
	}
	img, err := u.d.Images.Process(ctx, bytes.NewReader(data), imageproc.Options{Format: format, Quality: originalQuality})
	if err != nil {
		return NormalizedImage{}, err
	}
	return NormalizedImage{Data: img.Data, ContentType: img.ContentType, Width: img.Width, Height: img.Height}, nil
}
