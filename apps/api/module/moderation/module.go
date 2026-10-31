// Package moderation is photo and video screening, the moderator queues, warn / suspend / ban /
// restore, member notices, the ban list, appeals and selfie verification (moderation.md, MOD-*)
// (plan HF-3.4). It binds auth's ban-list and appeal ports through Port().
package moderation

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/faceverify"
	faceawsrek "api/component/faceverify/rekognition"
	facestub "api/component/faceverify/stub"
	"api/component/mailer/templates"
	"api/component/queue"
	"api/component/screening"
	screenrek "api/component/screening/rekognition"
	screenstub "api/component/screening/stub"
	"api/internal/platform"
	chatsport "api/module/chats/port"
	"api/module/moderation/biz"
	"api/module/moderation/model"
	"api/module/moderation/port"
	"api/module/moderation/storage"
	moderationhttp "api/module/moderation/transport/http"
	photosport "api/module/photos/port"
	safetyport "api/module/safety/port"
	usersport "api/module/users/port"
)

// Option wires what other modules provide.
type Option func(*biz.Deps)

// WithAccounts sets the users and auth modules (status, sessions, matches of a ban, identities).
func WithAccounts(a biz.Accounts) Option { return func(d *biz.Deps) { d.Accounts = a } }

// WithChats sets the chats module (chat photo decisions).
func WithChats(c biz.Chats) Option { return func(d *biz.Deps) { d.Chats = c } }

// WithObjects sets whole-object reads, writes and copies of the bucket.
func WithObjects(o biz.Objects) Option { return func(d *biz.Deps) { d.Objects = o } }

// WithPhotos sets the photos module's port.
func WithPhotos(p biz.Photos) Option { return func(d *biz.Deps) { d.Photos = p } }

// WithFlags sets the safety module's flag port.
func WithFlags(f biz.Flags) Option { return func(d *biz.Deps) { d.Flags = f } }

// WithFiles sets the files module (the selfie upload).
func WithFiles(f biz.Files) Option { return func(d *biz.Deps) { d.Files = f } }

// Module is the moderation module.
type Module struct {
	d       platform.Deps
	svc     *biz.Service
	handler *moderationhttp.Handler
	port    *port.Adapter
}

// New builds the module. In the OpenAPI dump (DB nil) no provider is dialled.
func New(d platform.Deps, opts ...Option) *Module {
	cfg := d.Config.Moderation
	bd := biz.Deps{
		Store: storage.New(d.DB), Signer: d.Uploads, Images: d.Images, Jobs: d.Jobs, Events: d.Events, Audit: d.Audit,
		Cache: d.Cache, Limiter: d.RateLimit, Clock: d.Clock, Log: d.Log, Mail: templates.New(d.Mailer),
		Config: biz.Config{
			BanListSecret: cfg.BanListSecret, RejectAt: cfg.PhotoScreeningRejectAt, ReviewAt: cfg.PhotoScreeningReviewAt,
			RejectLabels: cfg.PhotoScreeningRejectLabels, AutoApprove: cfg.VerificationAutoApprove,
			AutoApproveAt: cfg.VerificationAutoApproveAt, PublicWebURL: d.Config.PublicWebURL,
		},
	}
	bd.Photo, bd.Video, bd.Faces = providers(d)
	for _, opt := range opts {
		opt(&bd)
	}
	svc := biz.New(bd)
	return &Module{d: d, svc: svc, handler: &moderationhttp.Handler{Svc: svc, Guards: d.Guards}, port: port.New(svc)}
}

// providers picks the screening and face verification backends (MOD-29, MOD-72, MOD-68). A
// rekognition client that cannot be built falls back to the stub and logs.
func providers(d platform.Deps) (screening.Photo, screening.Video, faceverify.Verifier) {
	cfg := d.Config.Moderation
	var photo screening.Photo = screenstub.Photo{}
	var video screening.Video = screenstub.Video{}
	var faces faceverify.Verifier = facestub.Verifier{}
	if d.DB == nil {
		return photo, video, faces
	}
	ctx := context.Background()
	if cfg.PhotoScreeningProvider == screenrek.Name || cfg.VideoScreeningProvider == screenrek.Name {
		c, err := screenrek.New(ctx, screenrek.Options{Region: cfg.RekognitionRegion, AccessKeyID: cfg.RekognitionAccessKeyID, SecretAccessKey: cfg.RekognitionSecretAccessKey, KeyPrefix: d.Config.S3.KeyPrefix})
		switch {
		case err != nil:
			d.Log.Error("moderation: building the rekognition client failed, using the stub", "err", err)
		default:
			if cfg.PhotoScreeningProvider == screenrek.Name {
				photo = screenrek.Photo{Client: c}
			}
			if cfg.VideoScreeningProvider == screenrek.Name {
				video = screenrek.Video{Client: c}
			}
		}
	}
	if cfg.FaceVerificationProvider == faceawsrek.Name {
		if v, err := faceawsrek.New(ctx, faceawsrek.Options{Region: cfg.RekognitionRegion, AccessKeyID: cfg.RekognitionAccessKeyID, SecretAccessKey: cfg.RekognitionSecretAccessKey}); err != nil {
			d.Log.Error("moderation: building the face verifier failed, using the stub", "err", err)
		} else {
			faces = v
		}
	}
	return photo, video, faces
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter { return m.port }

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs binds the screening, suspension and purge jobs and the event listeners (ENG-474).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobScreen, m.svc.HandleScreen, queue.WithAttempts(biz.ScreenAttempts), queue.WithBackoff(5*time.Second), queue.WithTimeout(10*time.Minute))
	r.Register(model.JobEndSuspension, m.svc.HandleEndSuspension)
	r.Register(model.JobSweepScreening, m.svc.HandleSweepScreening)
	r.Register(model.JobSweepSuspension, m.svc.HandleSweepSuspensions)
	r.Register(model.JobSweepClaims, m.svc.HandleSweepClaims)
	r.Register(model.JobPurgeRejected, m.svc.HandlePurgeRejected)
	r.Register(model.JobPurgeSelfies, m.svc.HandlePurgeSelfies)
	for _, s := range []struct{ id, spec, job string }{
		{"moderation-sweep-screening", "*/10 * * * *", model.JobSweepScreening},
		{"moderation-sweep-suspensions", "0 * * * *", model.JobSweepSuspension},
		{"moderation-sweep-claims", "*/30 * * * *", model.JobSweepClaims},
		{"moderation-purge-rejected", "0 3 * * *", model.JobPurgeRejected},
		{"moderation-purge-selfies", "30 3 * * *", model.JobPurgeSelfies},
	} {
		if err := r.Schedule(s.id, s.spec, s.job, nil); err != nil {
			m.d.Log.Error("moderation: scheduling a job failed", "job", s.job, "err", err)
		}
	}
	events.Listen(r, model.Lane, photosport.TopicPhotoUploaded, m.svc.OnPhotoUploaded)
	events.Listen(r, model.Lane, photosport.TopicVideoUploaded, m.svc.OnVideoUploaded)
	events.Listen(r, model.Lane, chatsport.TopicPhotoPending, m.svc.OnChatPhoto)
	events.Listen(r, model.Lane, safetyport.TopicReported, m.svc.OnReported)
	events.Listen(r, model.Lane, usersport.TopicPurged, m.svc.OnPurged)
	// gen:jobs
}
