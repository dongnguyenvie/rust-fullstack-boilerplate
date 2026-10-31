// Package port is what other modules may use of the photos module: the first photo of many
// members (PHO-12), the galleries and counts the safety, users and notifications consumers still
// read, and the admin detail section. internal/app hands the Adapter to the consumers' interfaces.
package port

import (
	"context"

	"api/module/photos/biz"
)

// Photo is a gallery photo.
type Photo = biz.Photo

// AdminPhoto is a photo of the admin detail page.
type AdminPhoto = biz.AdminPhoto

// SourcePhoto is a live photo with its object (SAF-34).
type SourcePhoto = biz.SourcePhoto

// Adapter answers other modules from the photos use cases.
type Adapter struct {
	first   *biz.FirstPhotos
	gallery *biz.GalleryPhotos
	counts  *biz.PhotoCounts
	live    *biz.LivePhotos
	admin   *biz.AdminPhotos
}

// New builds the adapter on the module's store and deps.
func New(store biz.Store, d biz.Deps) *Adapter {
	return &Adapter{
		first: biz.NewFirstPhotos(store, d), gallery: biz.NewGalleryPhotos(store, d),
		counts: biz.NewPhotoCounts(store), live: biz.NewLivePhotos(store), admin: biz.NewAdminPhotos(store, d),
	}
}

// FirstPhotos are the read URLs of the first photo (position 0) of userIDs, keyed by member id;
// a member with an empty gallery is absent (PHO-12).
func (a *Adapter) FirstPhotos(ctx context.Context, userIDs []string) (map[string]string, error) {
	return a.first.Run(ctx, userIDs)
}

// VisiblePhotos are the galleries of userIDs by user id, in position order.
func (a *Adapter) VisiblePhotos(ctx context.Context, userIDs []string) (map[string][]Photo, error) {
	return a.gallery.Run(ctx, userIDs)
}

// CountUsable is the member's photos not removed; kept for users' onboarding check until BP-1.8.
func (a *Adapter) CountUsable(ctx context.Context, userID string) (int, error) {
	return a.counts.Active(ctx, userID)
}

// CountActive is the member's photos not removed.
func (a *Adapter) CountActive(ctx context.Context, userID string) (int, error) {
	return a.counts.Active(ctx, userID)
}

// LivePhotos lists the member's photos that are not deleted, in position order (SAF-34).
func (a *Adapter) LivePhotos(ctx context.Context, userID string) ([]SourcePhoto, error) {
	return a.live.Run(ctx, userID)
}

// DetailSection is the "photos" block of a member's detail page in the admin console (the
// admin port's UserDetailSection).
type DetailSection struct{ admin *biz.AdminPhotos }

// Section returns the admin detail section.
func (a *Adapter) Section() DetailSection { return DetailSection{admin: a.admin} }

// Name is the key of the section.
func (DetailSection) Name() string { return "photos" }

// Shape is the type of the section.
func (DetailSection) Shape() any { return []biz.AdminPhoto{} }

// Load lists every photo of the member, removed ones included.
func (s DetailSection) Load(ctx context.Context, userID string, _ bool) (any, error) {
	return s.admin.Run(ctx, userID)
}
