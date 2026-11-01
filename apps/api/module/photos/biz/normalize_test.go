package biz

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"testing"

	"api/component/imageproc/goimage"
	"api/module/photos/model"
)

type memObjects map[string][]byte

func (m memObjects) Get(_ context.Context, key string) ([]byte, error) { return m[key], nil }

func (m memObjects) Put(_ context.Context, key string, data []byte, _ string) error {
	m[key] = data
	return nil
}

func solid(w, h int) *image.RGBA {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for x := range w {
		for y := range h {
			img.Set(x, y, color.RGBA{R: 200, G: 40, B: 90, A: 255})
		}
	}
	return img
}

// PHO-2, PHO-4: the original is rewritten as JPEG, an undecodable or too small image is refused.
func TestNormalize(t *testing.T) {
	ctx := context.Background()
	encode := func(t *testing.T, enc func(*bytes.Buffer) error) []byte {
		t.Helper()
		var b bytes.Buffer
		if err := enc(&b); err != nil {
			t.Fatal(err)
		}
		return b.Bytes()
	}
	newUC := func(objs memObjects) *ConfirmPhotoUpload {
		return &ConfirmPhotoUpload{d: Deps{Images: goimage.New(), Objects: objs}}
	}

	t.Run("a png becomes a jpeg under its own key", func(t *testing.T) {
		objs := memObjects{"k": encode(t, func(b *bytes.Buffer) error { return png.Encode(b, solid(400, 500)) })}
		img, err := newUC(objs).normalize(ctx, "k")
		if err != nil {
			t.Fatal(err)
		}
		if img.ContentType != "image/jpeg" || img.Width != 400 || img.Height != 500 {
			t.Fatalf("image = %s %dx%d", img.ContentType, img.Width, img.Height)
		}
		if _, err := jpeg.Decode(bytes.NewReader(objs["k"])); err != nil {
			t.Fatalf("the stored original is not a jpeg: %v", err)
		}
	})

	t.Run("an undecodable file is PHOTO_INVALID", func(t *testing.T) {
		objs := memObjects{"k": []byte("not an image")}
		if _, err := newUC(objs).normalize(ctx, "k"); !errors.Is(err, model.ErrPhotoInvalid) {
			t.Fatalf("err = %v, want PHOTO_INVALID", err)
		}
		if string(objs["k"]) != "not an image" {
			t.Fatal("the original was overwritten")
		}
	})

	t.Run("a side under the minimum is PHOTO_INVALID", func(t *testing.T) {
		objs := memObjects{"k": encode(t, func(b *bytes.Buffer) error { return png.Encode(b, solid(model.PhotoMinSidePx-1, 800)) })}
		if _, err := newUC(objs).normalize(ctx, "k"); !errors.Is(err, model.ErrPhotoInvalid) {
			t.Fatalf("err = %v, want PHOTO_INVALID", err)
		}
	})
}
