package biz

import (
	"context"
	"strings"
	"time"

	"api/common/apperror"
	"api/common/ids"
	"api/common/paging"
	"api/internal/enum"
	"api/module/users/model"
)

// DirectoryCursor is the keyset of the member directory (JSON in the cursor, not a wire schema).
type DirectoryCursor struct {
	At time.Time
	ID string
}

// DirectoryQuery is one page read of the directory: ACTIVE members except ViewerID and Exclude,
// whose first name contains Query, newest first after After.
type DirectoryQuery struct {
	ViewerID string
	Exclude  []string
	Query    string
	After    *DirectoryCursor
	Limit    int
}

// MemberDirectoryStore is what the directory needs from storage.
type MemberDirectoryStore interface {
	// ListDirectory returns the members of the query, created_at then id descending.
	ListDirectory(ctx context.Context, q DirectoryQuery) ([]model.User, error)
}

// MemberDirectoryInput is the input of MemberDirectory.
type MemberDirectoryInput struct {
	ViewerID string
	Query    string
	Page     paging.Input
}

// MemberDirectoryRow is one member of the directory (ACC-192).
type MemberDirectoryRow struct {
	ID       string
	Name     string
	PhotoURL *string
	// CreatedAt is the keyset, not shown.
	CreatedAt time.Time
}

// MemberDirectory is ACC-190: the active members the viewer may meet, newest first.
type MemberDirectory struct {
	store MemberDirectoryStore
	d     Deps
}

// NewMemberDirectory returns the use case.
func NewMemberDirectory(store MemberDirectoryStore, d Deps) *MemberDirectory {
	return &MemberDirectory{store: store, d: d}
}

// Run reads one page; a malformed cursor is INVALID_CURSOR.
func (u *MemberDirectory) Run(ctx context.Context, in MemberDirectoryInput) (paging.Page[MemberDirectoryRow], error) {
	var cur *DirectoryCursor
	if in.Page.After != "" {
		var c DirectoryCursor
		if err := paging.Decode(in.Page.After, &c); err != nil {
			return paging.Page[MemberDirectoryRow]{}, err
		}
		if c.At.IsZero() || !ids.Valid(c.ID) {
			return paging.Page[MemberDirectoryRow]{}, apperror.BadRequest(apperror.CodeInvalidCursor, "")
		}
		cur = &c
	}
	// ACC-190: a member in a block with the viewer, either way, is not listed.
	blocked, err := u.d.Blocks.BlockedIDs(ctx, in.ViewerID)
	if err != nil {
		return paging.Page[MemberDirectoryRow]{}, err
	}
	rows, err := u.store.ListDirectory(ctx, DirectoryQuery{
		ViewerID: in.ViewerID, Exclude: blocked, Query: strings.TrimSpace(in.Query), After: cur, Limit: in.Page.Size() + 1,
	})
	if err != nil {
		return paging.Page[MemberDirectoryRow]{}, err
	}
	page, err := paging.Build(rows, in.Page, func(m model.User) any { return DirectoryCursor{At: m.CreatedAt, ID: m.ID} })
	if err != nil {
		return paging.Page[MemberDirectoryRow]{}, err
	}
	return paging.Page[MemberDirectoryRow]{Data: u.rows(ctx, page.Data), PageInfo: page.PageInfo}, nil
}

// rows adds the first photo of every member in one batch; a photo that cannot be read leaves the
// member without one.
func (u *MemberDirectory) rows(ctx context.Context, members []model.User) []MemberDirectoryRow {
	out := make([]MemberDirectoryRow, len(members))
	memberIDs := make([]string, len(members))
	for i, m := range members {
		memberIDs[i] = m.ID
	}
	photos, err := u.d.Photos.FirstPhotoURLs(ctx, memberIDs)
	if err != nil {
		u.d.Log.WarnContext(ctx, "users: directory photos", "err", err)
	}
	for i, m := range members {
		row := MemberDirectoryRow{ID: m.ID, CreatedAt: m.CreatedAt}
		if m.FirstName != nil {
			row.Name = *m.FirstName
		}
		if url, ok := photos[m.ID]; ok {
			row.PhotoURL = &url
		}
		out[i] = row
	}
	return out
}

// MemberCardStore is what opening one member needs from storage.
type MemberCardStore interface {
	FindUser(ctx context.Context, id string) (*model.User, error)
}

// MemberCard is ACC-193: one member by id, as the directory shows them.
type MemberCard struct {
	store MemberCardStore
	d     Deps
}

// NewMemberCard returns the use case.
func NewMemberCard(store MemberCardStore, d Deps) *MemberCard { return &MemberCard{store: store, d: d} }

// Run answers NOT_FOUND for a member that is not ACTIVE or is in a block with the viewer.
func (u *MemberCard) Run(ctx context.Context, viewerID, memberID string) (MemberDirectoryRow, error) {
	m, err := u.store.FindUser(ctx, memberID)
	if err != nil {
		return MemberDirectoryRow{}, err
	}
	if m == nil || m.Status != string(enum.MemberStatusActive) {
		return MemberDirectoryRow{}, model.ErrNotFound
	}
	blocked, err := u.d.Blocks.BlockedIDs(ctx, viewerID)
	if err != nil {
		return MemberDirectoryRow{}, err
	}
	for _, id := range blocked {
		if id == memberID {
			return MemberDirectoryRow{}, model.ErrNotFound
		}
	}
	return (&MemberDirectory{d: u.d}).rows(ctx, []model.User{*m})[0], nil
}
