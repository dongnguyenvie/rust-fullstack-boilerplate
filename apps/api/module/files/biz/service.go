// Package biz is the use cases of the files module: the presign, confirm and attach flow of
// uploads, and the orphan cleanup.
package biz

import (
	"context"
	"log/slog"
	"strings"
	"time"

	"api/common/clock"
	"api/component/uploadprovider"
	"api/module/files/model"
)

// Store is what the use cases need from the database.
type Store interface {
	createStore
	confirmStore
	attachStore
	cleanupStore
}

// Service is the files use cases.
type Service struct {
	store     Store
	uploads   uploadprovider.Provider
	clock     clock.Clock
	log       *slog.Logger
	publicURL string
	keyPrefix string
	ttl       time.Duration
}

// Options configure the service (S3_PUBLIC_URL, S3_KEY_PREFIX, S3_PRESIGN_TTL_S).
type Options struct {
	PublicURL string
	KeyPrefix string
	TTL       time.Duration
}

// New returns the service.
func New(store Store, uploads uploadprovider.Provider, clk clock.Clock, log *slog.Logger, o Options) *Service {
	if o.TTL <= 0 {
		o.TTL = 15 * time.Minute
	}
	return &Service{
		store: store, uploads: uploads, clock: clk, log: log,
		publicURL: strings.TrimRight(o.PublicURL, "/"),
		keyPrefix: strings.Trim(o.KeyPrefix, "/"),
		ttl:       o.TTL,
	}
}

// PublicURL is the URL of a public file's object, or "" when the bucket has no public base URL.
func (s *Service) PublicURL(f model.File) string {
	if !f.IsPublic || s.publicURL == "" {
		return ""
	}
	if s.keyPrefix != "" {
		return s.publicURL + "/" + s.keyPrefix + "/" + f.StorageKey
	}
	return s.publicURL + "/" + f.StorageKey
}

func (s *Service) owned(ctx context.Context, id, userID string) (model.File, error) {
	f, ok, err := s.store.FindOwned(ctx, id, userID)
	if err != nil {
		return model.File{}, err
	}
	if !ok {
		return model.File{}, model.ErrFileNotFound
	}
	return f, nil
}
