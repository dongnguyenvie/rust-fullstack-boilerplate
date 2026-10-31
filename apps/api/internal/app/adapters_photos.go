package app

import (
	"context"
	"errors"

	"api/component/uploadprovider"
)

// photosObjects gives photos the whole-object reads and writes of the upload provider, which the
// offline runtime (cmd/openapi, the checks) does not have: a blur or an export then fails.
type photosObjects struct{ uploads uploadprovider.Provider }

var errPhotosNoUploads = errors.New("photos: no upload provider")

func (o photosObjects) Get(ctx context.Context, key string) ([]byte, error) {
	if o.uploads == nil {
		return nil, errPhotosNoUploads
	}
	return o.uploads.Get(ctx, key)
}

func (o photosObjects) Put(ctx context.Context, key string, data []byte, contentType string) error {
	if o.uploads == nil {
		return errPhotosNoUploads
	}
	return o.uploads.Put(ctx, key, data, contentType)
}
