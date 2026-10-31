package app

import (
	"context"

	"api/internal/enum"
	authport "api/module/auth/port"
	chatsbiz "api/module/chats/biz"
	moderationport "api/module/moderation/port"
	photosbiz "api/module/photos/biz"
	safetybiz "api/module/safety/biz"
	subscriptionsbiz "api/module/subscriptions/biz"
	subscriptionsport "api/module/subscriptions/port"
	usersbiz "api/module/users/biz"
)

// usersLate holds the providers users is built before; modules.go sets each once it is built,
// and every call happens after startup.
type usersLate struct {
	// moderation takes users' accounts (users ↔ moderation).
	moderation      *moderationport.Adapter
	moderationReads moderationport.UsersReads
}

// usersBans answers users' ban-list check (a new email or phone) from moderation.
type usersBans struct{ late *usersLate }

func (b usersBans) IsBanned(ctx context.Context, q authport.BanListQuery) (bool, error) {
	return b.late.moderation.IsBanned(ctx, banQuery(q))
}

// usersAdminIndex gives users the member search filters and marks other modules own (ADM-8): the
// report id of moderation, and one batch per page of members from subscriptions (tier) and
// moderation (flags, open reports).
type usersAdminIndex struct {
	paid subscriptionsport.UsersReads
	late *usersLate
}

func (a usersAdminIndex) PaidAmong(ctx context.Context, ids []string, tier enum.SubscriptionTier) (map[string]bool, error) {
	return a.paid.PaidAmong(ctx, ids, tier)
}

func (a usersAdminIndex) ReportedUserOf(ctx context.Context, reportID string) (string, bool, error) {
	return a.late.moderation.ReportedUserOf(ctx, reportID)
}

func (a usersAdminIndex) FlaggedAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return a.late.moderationReads.FlaggedAmong(ctx, ids)
}

func (a usersAdminIndex) OpenReportedAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return a.late.moderationReads.OpenReportedAmong(ctx, ids)
}

// usersExports gives the data export of users the files of the other modules (ACC-141). photos and
// subscriptions are built before users; chats and safety take users' reads (users ↔ each), so
// modules.go sets them once they are built, and every call happens after startup. The rules (first
// names, the file layout) are users' (biz/member_files.go); this only maps each module's export
// and names the member each row mentions.
type usersExports struct {
	photos interface {
		Export(ctx context.Context, userID string) (photosbiz.Export, error)
	}
	chats interface {
		Export(ctx context.Context, userID string) ([]chatsbiz.ExportMessage, error)
	}
	safety interface {
		Export(ctx context.Context, userID string) (safetybiz.Export, error)
	}
	subscriptions interface {
		Export(ctx context.Context, userID string) (subscriptionsbiz.Export, error)
	}
}

var _ usersbiz.Exports = (*usersExports)(nil)

// Profile is empty: the profiles module is gone.
// TODO(BP-1.8): the export loses its profile, matches and swipes files.
func (e *usersExports) Profile(context.Context, string) (usersbiz.ProfileExport, error) {
	return usersbiz.ProfileExport{Prompts: []any{}, ConnectedAccounts: []any{}}, nil
}

func (e *usersExports) Photos(ctx context.Context, userID string) (usersbiz.PhotosExport, error) {
	p, err := e.photos.Export(ctx, userID)
	out := usersbiz.PhotosExport{Photos: nonNil(p.Photos), Video: p.Video}
	for _, b := range p.Bodies {
		out.Bodies = append(out.Bodies, usersbiz.ExportFile{Name: b.Name, Body: b.Body})
	}
	return out, err
}

// Matches is empty: the matches module is gone (TODO(BP-1.8) above).
func (e *usersExports) Matches(context.Context, string) ([]usersbiz.ExportRecord, error) {
	return []usersbiz.ExportRecord{}, nil
}

func (e *usersExports) Messages(ctx context.Context, userID string) ([]usersbiz.ExportRecord, error) {
	rows, err := e.chats.Export(ctx, userID)
	out := make([]usersbiz.ExportRecord, len(rows))
	for i, m := range rows {
		out[i] = usersbiz.ExportRecord{Row: m, Key: m.ID, Ref: m.RecipientID}
	}
	return out, err
}

// Swipes is empty: the swipes module is gone (TODO(BP-1.8) above).
func (e *usersExports) Swipes(context.Context, string) ([]usersbiz.ExportRecord, error) {
	return []usersbiz.ExportRecord{}, nil
}

func (e *usersExports) Safety(ctx context.Context, userID string) (usersbiz.SafetyExport, error) {
	made, err := e.safety.Export(ctx, userID)
	out := usersbiz.SafetyExport{
		Blocks:  make([]usersbiz.ExportRecord, len(made.Blocks)),
		Reports: make([]usersbiz.ExportRecord, len(made.Reports)),
	}
	for i, b := range made.Blocks {
		out.Blocks[i] = usersbiz.ExportRecord{Row: b, Ref: b.BlockedID}
	}
	for i, r := range made.Reports {
		out.Reports[i] = usersbiz.ExportRecord{Row: r, Ref: r.ReportedID}
	}
	return out, err
}

func (e *usersExports) Subscriptions(ctx context.Context, userID string) (any, error) {
	return e.subscriptions.Export(ctx, userID)
}

func nonNil[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}
