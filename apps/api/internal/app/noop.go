package app

import (
	"context"
	"errors"
	"io"

	"api/component/imageproc"
	"api/component/storeverify"
)

// No-op adapters for providers that are not merged yet. Each has a TODO naming the phase that
// replaces it; a module phase that wires a cross-module interface to a no-op adds one here.

// errNotImplemented is returned by every no-op adapter.
var errNotImplemented = errors.New("not implemented yet")

// noopImages stands in for the image processor.
// TODO(HF-3.1): the photos phase picks the imageproc driver and replaces this.
type noopImages struct{}

func (noopImages) Probe(context.Context, io.Reader) (imageproc.Info, error) {
	return imageproc.Info{}, errNotImplemented
}

func (noopImages) Process(context.Context, io.Reader, imageproc.Options) (imageproc.Image, error) {
	return imageproc.Image{}, errNotImplemented
}

// noopStore stands in for the App Store and Google Play verifiers.
// TODO(HF-3.5): the subscriptions phase adds the real verifiers.
type noopStore struct{}

func (noopStore) Verify(context.Context, storeverify.Purchase) (storeverify.Transaction, error) {
	return storeverify.Transaction{}, errNotImplemented
}

func (noopStore) DecodeNotification(context.Context, []byte) (storeverify.Notification, error) {
	return storeverify.Notification{}, errNotImplemented
}
