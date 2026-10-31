// Package moderation is photo and video screening, the moderator queues, warn / suspend / ban /
// restore, member notices, the ban list, appeals and selfie verification (moderation.md, MOD-*)
// (plan HF-3.4). The queues, sanctions, ban list and appeals are biz/; screening (screening/) and
// selfie verification (verification/) are sub-folders with their own layers (ENG-350) that share
// biz's claims and audit entry. It reads safety's reports and flags, admin's staff accounts and
// users' demo members through their ports, and binds auth's ban-list and appeal ports through
// Port().
package moderation

import (
	"context"
	"encoding/json"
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
	"api/middleware"
	chatsport "api/module/chats/port"
	"api/module/moderation/biz"
	"api/module/moderation/model"
	"api/module/moderation/port"
	screeningbiz "api/module/moderation/screening/biz"
	screeningstorage "api/module/moderation/screening/storage"
	"api/module/moderation/storage"
	moderationhttp "api/module/moderation/transport/http"
	verificationbiz "api/module/moderation/verification/biz"
	verificationstorage "api/module/moderation/verification/storage"
	photosport "api/module/photos/port"
	safetyport "api/module/safety/port"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Accounts are the status, sessions, matches and identities of members (users, auth, matches).
	Accounts biz.Accounts
	// ProfileFields blanks a profile field for CLEAR_CONTENT (profiles).
	ProfileFields biz.ProfileFields
	// Reports are the reports and their evidence the queues read and close (safety).
	Reports biz.Reports
	// UserFlags are the automatic flags the flag queue reads and resolves (safety).
	UserFlags biz.UserFlags
	// Staff are the moderators' emails (admin).
	Staff biz.Staff
	// DemoMembers leaves demo members out of the REPORTS and BANS metrics (users).
	DemoMembers biz.DemoMembers
	// Badges are the verified badge of a profile (profiles).
	Badges verificationbiz.Badges
	// Flags raises the automatic-rejection flag (safety).
	Flags screeningbiz.Flags
	// ChatPhotos shows or removes a screened chat photo (chats).
	ChatPhotos screeningbiz.ChatPhotos
	// Originals rewrites an original without metadata (photos).
	Originals screeningbiz.Originals
	// Removals take a rejected photo or video off the profile (photos).
	Removals screeningbiz.Removals
	// PhotoRows are the main-photo check and the rewritten original's row (photos).
	PhotoRows screeningbiz.PhotoRows
	// MediaStatus sets the moderation status of a photo or video (photos).
	MediaStatus screeningbiz.MediaStatus
	// PendingMedia pages the pending photos and videos for the sweep (photos).
	PendingMedia screeningbiz.PendingMedia
	// ApprovedMedia are a reported member's approved photos and video (photos).
	ApprovedMedia screeningbiz.ApprovedMedia
	// Photos are the approved photos a selfie is checked against (photos).
	Photos verificationbiz.Photos
	// Files is the selfie upload (files).
	Files verificationbiz.Files
}

// Module is the moderation module.
type Module struct {
	d            platform.Deps
	store        *storage.Store
	deps         biz.Deps
	guards       *middleware.Guards
	screenStore  *screeningstorage.Store
	screening    screeningbiz.Deps
	verifyStore  *verificationstorage.Store
	verification verificationbiz.Deps
}

// New builds the module. In the OpenAPI dump (DB nil) no provider is dialled.
func New(d platform.Deps, p Providers) *Module {
	cfg := d.Config.Moderation
	store := storage.New(d.DB)
	deps := biz.Deps{
		Clock: d.Clock, Log: d.Log, Events: d.Events, Jobs: d.Jobs, Audit: d.Audit, Cache: d.Cache, Limiter: d.RateLimit,
		Signer: d.Uploads, Mail: templates.New(d.Mailer),
		Config:   biz.Config{BanListSecret: cfg.BanListSecret, PublicWebURL: d.Config.PublicWebURL},
		Accounts: p.Accounts, Profiles: p.ProfileFields, Reports: p.Reports, Flags: p.UserFlags, Staff: p.Staff, DemoMembers: p.DemoMembers,
	}
	claims, audit := biz.NewClaims(store, deps), biz.NewRecorder(deps)
	photo, video, faces := providers(d)
	return &Module{
		d: d, store: store, deps: deps, guards: d.Guards,
		screenStore: screeningstorage.New(d.DB),
		screening: screeningbiz.Deps{
			Clock: d.Clock, Log: d.Log, Events: d.Events, Jobs: d.Jobs, Images: d.Images, Photo: photo, Video: video,
			Objects: d.Uploads, Signer: d.Uploads,
			Config: screeningbiz.Config{RejectAt: cfg.PhotoScreeningRejectAt, ReviewAt: cfg.PhotoScreeningReviewAt, RejectLabels: cfg.PhotoScreeningRejectLabels},
			Claims: claims, Audit: audit, Originals: p.Originals, PhotoRows: p.PhotoRows, MediaStatus: p.MediaStatus, ChatPhotos: p.ChatPhotos,
			Flags: p.Flags, PendingMedia: p.PendingMedia, ApprovedMedia: p.ApprovedMedia, Removals: p.Removals,
		},
		verifyStore: verificationstorage.New(d.DB),
		verification: verificationbiz.Deps{
			Clock: d.Clock, Log: d.Log, Events: d.Events, Images: d.Images, Faces: faces, Objects: d.Uploads, Signer: d.Uploads,
			Config: verificationbiz.Config{AutoApprove: cfg.VerificationAutoApprove, AutoApproveAt: cfg.VerificationAutoApproveAt},
			Claims: claims, Audit: audit, Members: p.Accounts, Photos: p.Photos, Badges: p.Badges, Files: p.Files,
		},
	}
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
func (m *Module) Port() *port.Adapter {
	return port.New(port.Cases{
		FindBan: biz.NewFindBan(m.store, m.deps), Offers: biz.NewAppealOffers(m.store, m.deps),
		EndSuspension: biz.NewEndSuspension(m.store, m.deps), DayCounts: biz.NewDayCounts(m.store, m.deps),
		Outcome: verificationbiz.NewVerificationOutcome(m.verifyStore), Reports: m.deps.Reports,
		Sections: moderationhttp.Sections(m.store, m.deps, screeningbiz.NewPhotoScreenings(m.screenStore)),
	})
}

// Register adds the operations.
func (m *Module) Register(api huma.API) {
	(&moderationhttp.Handler{
		Store: m.store, Deps: m.deps, Guards: m.guards,
		ScreeningStore: m.screenStore, ScreeningDeps: m.screening,
		VerificationStore: m.verifyStore, VerificationDeps: m.verification,
	}).Register(api)
}

// Jobs binds the screening, suspension and purge jobs, their schedules and the event listeners
// (ENG-474); job, schedule and lane names never change (ENG-476, ENG-483).
func (m *Module) Jobs(r queue.Registry) {
	screen := screeningbiz.NewScreen(m.screenStore, m.screening)
	r.Register(model.JobScreen, func(ctx context.Context, j queue.Job) error {
		var p model.ScreenJob
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return queue.Permanent(err)
		}
		return screen.Run(ctx, p, j.Attempt >= model.ScreenAttempts)
	}, queue.WithAttempts(model.ScreenAttempts), queue.WithBackoff(5*time.Second), queue.WithTimeout(10*time.Minute))
	ends := biz.NewEndSuspension(m.store, m.deps)
	r.Register(model.JobEndSuspension, func(ctx context.Context, j queue.Job) error {
		var p model.EndSuspensionJob
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return queue.Permanent(err)
		}
		_, err := ends.Run(ctx, p.UserID, p.ActionID)
		return err
	})
	sweep := screeningbiz.NewSweepScreening(m.screenStore, m.screening)
	r.Register(model.JobSweepScreening, func(ctx context.Context, _ queue.Job) error { return sweep.Run(ctx) })
	r.Register(model.JobSweepSuspension, func(ctx context.Context, _ queue.Job) error { return ends.Sweep(ctx) })
	sweepClaims := biz.NewSweepClaims(m.store, m.deps)
	r.Register(model.JobSweepClaims, func(ctx context.Context, _ queue.Job) error { return sweepClaims.Run(ctx) })
	purgeRejected := screeningbiz.NewPurgeRejected(m.screenStore, m.screening)
	r.Register(model.JobPurgeRejected, func(ctx context.Context, _ queue.Job) error { return purgeRejected.Run(ctx) })
	purgeSelfies := verificationbiz.NewPurgeSelfies(m.verifyStore, m.verification)
	r.Register(model.JobPurgeSelfies, func(ctx context.Context, _ queue.Job) error { return purgeSelfies.Run(ctx) })
	for _, s := range []struct{ id, spec, job string }{
		{model.ScheduleSweepScreening, model.CronSweepScreening, model.JobSweepScreening},
		{model.ScheduleSweepSuspensions, model.CronSweepSuspensions, model.JobSweepSuspension},
		{model.ScheduleSweepClaims, model.CronSweepClaims, model.JobSweepClaims},
		{model.SchedulePurgeRejected, model.CronPurgeRejected, model.JobPurgeRejected},
		{model.SchedulePurgeSelfies, model.CronPurgeSelfies, model.JobPurgeSelfies},
	} {
		if err := r.Schedule(s.id, s.spec, s.job, nil); err != nil {
			m.d.Log.Error("moderation: scheduling a job failed", "job", s.job, "err", err)
		}
	}
	events.Listen(r, model.Lane, photosport.TopicPhotoUploaded, screeningbiz.NewOnPhotoUploaded(m.screenStore, m.screening).Run)
	events.Listen(r, model.Lane, photosport.TopicVideoUploaded, screeningbiz.NewOnVideoUploaded(m.screenStore, m.screening).Run)
	events.Listen(r, model.Lane, chatsport.TopicPhotoPending, screeningbiz.NewOnChatPhoto(m.screenStore, m.screening).Run)
	events.Listen(r, model.Lane, safetyport.TopicReported, screeningbiz.NewOnReported(m.screenStore, m.screening).Run)
	events.Listen(r, model.Lane, usersport.TopicPurged, verificationbiz.NewOnPurged(m.verifyStore, m.verification).Run)
	// gen:jobs
}
