// Package files is the upload flow of every feature that takes a file: presign, confirm, attach
// and release, and the orphan cleanup.
package files

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/queue"
	"api/internal/platform"
	"api/module/files/biz"
	"api/module/files/model"
	"api/module/files/port"
	"api/module/files/storage"
	filehttp "api/module/files/transport/http"
)

const jobCleanupOrphans = "files.cleanup-orphans"

// Module is the files module.
type Module struct {
	svc     *biz.Service
	handler *filehttp.Handler
	d       platform.Deps
}

// New builds the module.
func New(d platform.Deps) *Module {
	svc := biz.New(storage.New(d.DB), d.Uploads, d.Clock, d.Log, biz.Options{
		PublicURL: d.Config.S3.PublicURL,
		KeyPrefix: d.Config.S3.KeyPrefix,
		TTL:       time.Duration(d.Config.S3.PresignTTLS) * time.Second,
	})
	return &Module{svc: svc, handler: &filehttp.Handler{Svc: svc, Guards: d.Guards}, d: d}
}

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs binds the hourly orphan cleanup.
func (m *Module) Jobs(r queue.Registry) {
	r.Register(jobCleanupOrphans, func(ctx context.Context, _ queue.Job) error {
		_, err := m.svc.CleanupOrphans(ctx)
		return err
	})
	if err := r.Schedule("files-cleanup-orphans", "0 * * * *", jobCleanupOrphans, nil); err != nil {
		m.d.Log.Error("schedule files cleanup", "err", err)
	}
	// gen:jobs
}

// Port is the files module for other modules.
func (m *Module) Port() port.Files { return portAdapter{svc: m.svc} }

type portAdapter struct{ svc *biz.Service }

func view(f model.File) port.File {
	return port.File{
		ID: f.ID, FeatureType: f.FeatureType, Status: f.Status,
		StorageKey: f.StorageKey, Bucket: f.Bucket, ContentType: f.ContentType, Size: f.Size,
	}
}

func (p portAdapter) Presign(ctx context.Context, userID string, in port.PresignInput) (port.Upload, error) {
	r, err := p.svc.CreatePresignedUpload(ctx, userID, biz.PresignInput{
		Filename: in.Filename, ContentType: in.ContentType, FileSize: in.FileSize, FeatureType: in.FeatureType,
	})
	if err != nil {
		return port.Upload{}, err
	}
	return port.Upload{File: view(r.File), UploadURL: r.UploadURL, ExpiresIn: r.ExpiresIn, ExpiresAt: r.ExpiresAt}, nil
}

func (p portAdapter) Confirm(ctx context.Context, id, userID string) (port.File, error) {
	f, err := p.svc.ConfirmUpload(ctx, id, userID)
	return view(f), err
}

func (p portAdapter) Get(ctx context.Context, id, userID string) (port.File, error) {
	f, err := p.svc.Get(ctx, id, userID)
	return view(f), err
}

func (p portAdapter) Attach(ctx context.Context, id, userID string) (bool, error) {
	return p.svc.Attach(ctx, id, userID)
}

func (p portAdapter) Release(ctx context.Context, id string) error { return p.svc.Release(ctx, id) }

func (p portAdapter) ReadURL(ctx context.Context, id string, ttl time.Duration) (string, error) {
	return p.svc.ReadURLByID(ctx, id, ttl)
}
