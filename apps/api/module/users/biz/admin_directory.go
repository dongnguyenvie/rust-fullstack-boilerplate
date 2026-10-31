package biz

import (
	"context"
	"strings"

	"api/common/ids"
	"api/common/paging"
	"api/common/reqctx"
	"api/component/audit"
	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/users/model"
)

// AdminUserQuery is the member search; empty fields do not filter. Demo members never match.
type AdminUserQuery struct {
	// Email is an exact contact address.
	Email string
	// IDs limits to these ids (search by member or report id).
	IDs []string
	// FirstNamePrefix matches case-insensitively, OR the member is one of OrIDs.
	FirstNamePrefix string
	OrIDs           []string
	Status          string
	AfterID         string
	Limit           int
}

// AdminDirectoryStore is the member search.
type AdminDirectoryStore interface {
	FindUser(ctx context.Context, id string) (*model.User, error)
	SearchUsers(ctx context.Context, q AdminUserQuery) ([]model.User, error)
}

// AdminUserIndex answers the search filters and list marks other modules own (ADM-8, ADM-9), one
// batch per page of members: subscriptions the tier, moderation the report id, the flags and the
// open reports.
type AdminUserIndex interface {
	// ReportedUserOf returns the reported member of a report id (search by report id).
	ReportedUserOf(ctx context.Context, reportID string) (string, bool, error)
	// PaidAmong are the ids with an active or grace entitlement of tier; "" is any paid tier.
	PaidAmong(ctx context.Context, ids []string, tier enum.SubscriptionTier) (map[string]bool, error)
	// FlaggedAmong are the ids with an unresolved automatic flag.
	FlaggedAmong(ctx context.Context, ids []string) (map[string]bool, error)
	// OpenReportedAmong are the ids with an open report against them.
	OpenReportedAmong(ctx context.Context, ids []string) (map[string]bool, error)
}

// MaskEmail is `ab***@example.com`: enough to recognise an address, not to read it.
func MaskEmail(email string) string {
	local, domain, _ := strings.Cut(email, "@")
	return local[:min(2, len(local))] + "***@" + domain
}

func isDeleted(u *model.User) bool {
	return u.DeletedAt != nil || u.Status == string(enum.MemberStatusDeleted)
}

// AdminDirectory implements adminport.UserDirectory (ADM-8..10): member id, report id, first name
// prefix; email and provider subject need user:read_private. Newest first, cursor paged.
type AdminDirectory struct {
	store AdminDirectoryStore
	d     Deps
}

var _ adminport.UserDirectory = (*AdminDirectory)(nil)

// NewAdminDirectory returns the use case.
func NewAdminDirectory(store AdminDirectoryStore, d Deps) *AdminDirectory {
	return &AdminDirectory{store: store, d: d}
}

// denyPrivate is ADM-6: refuses with PERMISSION_REQUIRED and writes permission_denied.
func (u *AdminDirectory) denyPrivate(ctx context.Context, operation string) error {
	a, _ := reqctx.AdminFrom(ctx)
	c := reqctx.ClientFrom(ctx)
	err := u.d.Audit.Write(ctx, audit.Event{
		ID: ids.New(), ActorID: a.AdminID, Action: model.AuditActionPermissionDenied, EntityType: model.AuditEntityAdminAccount,
		EntityID: a.AdminID, RequestID: reqctx.RequestID(ctx), CreatedAt: u.d.Clock.Now(), ActorIP: c.IP, UserAgent: c.UserAgent,
		AfterState: map[string]any{"operation": operation, "required": []string{string(enum.PermissionKeyUserReadPrivate)}},
	})
	if err != nil {
		u.d.Log.WarnContext(ctx, "users: permission_denied not audited", "err", err)
	}
	return model.ErrPermissionRequired
}

// Search implements adminport.UserDirectory.
func (u *AdminDirectory) Search(ctx context.Context, f adminport.UserSearch) (paging.Page[adminport.UserListItem], error) {
	empty := paging.Page[adminport.UserListItem]{}
	q := AdminUserQuery{Status: string(f.Status)}
	if text := strings.TrimSpace(f.Query); text != "" {
		switch {
		case strings.Contains(text, "@"):
			if !f.CanSeePrivate {
				return empty, u.denyPrivate(ctx, "adminUsers.searchByEmail")
			}
			q.Email = strings.ToLower(text)
		case ids.Valid(text):
			id := strings.ToLower(text)
			q.IDs = []string{id}
			reported, ok, err := u.d.AdminIndex.ReportedUserOf(ctx, id)
			if err != nil {
				return empty, err
			}
			if ok {
				q.IDs = append(q.IDs, reported)
			}
		default:
			q.FirstNamePrefix = text
			if f.CanSeePrivate {
				subjectIDs, err := u.d.Identities.UserIDsBySubject(ctx, text)
				if err != nil {
					return empty, err
				}
				q.OrIDs = subjectIDs
			}
		}
	}
	if f.Page.After != "" {
		var c struct {
			ID string `json:"id"`
		}
		if err := paging.Decode(f.Page.After, &c); err != nil {
			return empty, err
		}
		q.AfterID = c.ID
	}
	items, err := u.scan(ctx, q, f)
	if err != nil {
		return empty, err
	}
	return paging.Build(items, f.Page, func(r adminport.UserListItem) any { return map[string]string{"id": r.ID} })
}

// scan reads the members newest first in batches, keeps the ones the tier, flagged and open-report
// filters accept (each answered by its owner for the batch's ids) and stops at one row past the
// page.
func (u *AdminDirectory) scan(ctx context.Context, q AdminUserQuery, f adminport.UserSearch) ([]adminport.UserListItem, error) {
	want := f.Page.Size() + 1
	batch := max(want, 100)
	var items []adminport.UserListItem
	for len(items) < want {
		q.Limit = batch
		rows, err := u.store.SearchUsers(ctx, q)
		if err != nil || len(rows) == 0 {
			return items, err
		}
		batchIDs := make([]string, len(rows))
		for i := range rows {
			batchIDs[i] = rows[i].ID
		}
		marks, err := u.marks(ctx, batchIDs, f.Tier)
		if err != nil {
			return nil, err
		}
		for i := range rows {
			if len(items) == want {
				break
			}
			if marks.rejects(rows[i].ID, f) {
				continue
			}
			items = append(items, u.item(&rows[i], f.CanSeePrivate, marks))
		}
		if len(rows) < batch {
			break
		}
		q.AfterID = rows[len(rows)-1].ID
	}
	return items, nil
}

// batchMarks are the owners' answers for one batch of members.
type batchMarks struct {
	paid, flagged, reported map[string]bool
}

func (u *AdminDirectory) marks(ctx context.Context, batchIDs []string, tier enum.SubscriptionTier) (batchMarks, error) {
	var m batchMarks
	var err error
	if tier != "" {
		want := tier
		if tier == enum.SubscriptionTierFree {
			want = ""
		}
		if m.paid, err = u.d.AdminIndex.PaidAmong(ctx, batchIDs, want); err != nil {
			return m, err
		}
	}
	if m.flagged, err = u.d.AdminIndex.FlaggedAmong(ctx, batchIDs); err != nil {
		return m, err
	}
	m.reported, err = u.d.AdminIndex.OpenReportedAmong(ctx, batchIDs)
	return m, err
}

// rejects is true when the member fails the tier, flagged or open-report filter.
func (m batchMarks) rejects(id string, f adminport.UserSearch) bool {
	switch f.Tier {
	case "":
	case enum.SubscriptionTierFree:
		if m.paid[id] {
			return true
		}
	default:
		if !m.paid[id] {
			return true
		}
	}
	if f.Flagged != nil && m.flagged[id] != *f.Flagged {
		return true
	}
	return f.HasOpenReport != nil && m.reported[id] != *f.HasOpenReport
}

func (u *AdminDirectory) item(m *model.User, canSeePrivate bool, marks batchMarks) adminport.UserListItem {
	item := adminport.UserListItem{
		ID: m.ID, Status: enum.MemberStatus(m.Status), Deleted: isDeleted(m), CreatedAt: m.CreatedAt,
		Flagged: marks.flagged[m.ID], HasOpenReport: marks.reported[m.ID],
	}
	// ADM-10: a deleted account shows no content, only its moderation history.
	if !item.Deleted {
		item.FirstName = m.FirstName
		email := m.Email
		if !canSeePrivate {
			email = MaskEmail(email)
		}
		item.Email = &email
	}
	return item
}

// Exists implements adminport.UserDirectory: a real (non-demo) member.
func (u *AdminDirectory) Exists(ctx context.Context, userID string) (bool, error) {
	if !ids.Valid(userID) {
		return false, nil
	}
	m, err := u.store.FindUser(ctx, userID)
	return err == nil && m != nil && !m.IsDemo, err
}
