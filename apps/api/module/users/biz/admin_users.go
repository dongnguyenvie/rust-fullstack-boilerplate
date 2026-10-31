package biz

import (
	"context"
	"slices"
	"strings"
	"time"

	"api/common/ids"
	"api/common/paging"
	"api/common/reqctx"
	"api/component/audit"
	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

// AdminUserQuery is the member search; empty fields do not filter.
type AdminUserQuery struct {
	// Email is an exact contact address.
	Email string
	// IDs limits to these ids (search by member or report id).
	IDs []string
	// FirstNamePrefix matches case-insensitively, OR the member is one of OrIDs.
	FirstNamePrefix string
	OrIDs           []string
	Status          string
	// In and NotIn are id sets every row must (not) belong to (tier, flagged, open report).
	In      [][]string
	NotIn   [][]string
	AfterID string
	Limit   int
}

// AdminStore is the member search and the users-owned part of the detail.
type AdminStore interface {
	SearchUsers(ctx context.Context, q AdminUserQuery) ([]model.User, error)
	UserIDsBySubject(ctx context.Context, subject string) ([]string, error)
	ActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error)
}

// AdminUserSection fills the detail sections other modules own.
type AdminUserSection = port.AdminUserSection

// AdminUserIndex answers the filters other modules own.
type AdminUserIndex = port.AdminUserIndex

// AdminUsersFilter is the adminUsers input (ADM-8, ADM-9).
type AdminUsersFilter struct {
	Query         string
	Status        string
	Tier          string
	Flagged       *bool
	HasOpenReport *bool
	Page          paging.Input
}

// AdminUserListItem is one search result; email masked without user:read_private, no content
// for a deleted account (ADM-10).
type AdminUserListItem struct {
	ID            string    `json:"id"`
	Email         *string   `json:"email"`
	FirstName     *string   `json:"firstName"`
	Status        string    `json:"status"`
	Deleted       bool      `json:"deleted"`
	CreatedAt     time.Time `json:"createdAt"`
	Flagged       bool      `json:"flagged"`
	HasOpenReport bool      `json:"hasOpenReport"`
}

// MaskEmail is `ab***@example.com`: enough to recognise an address, not to read it.
func MaskEmail(email string) string {
	local, domain, _ := strings.Cut(email, "@")
	return local[:min(2, len(local))] + "***@" + domain
}

func canSeePrivate(ctx context.Context) (reqctx.Admin, bool) {
	a, _ := reqctx.AdminFrom(ctx)
	return a, enum.RoleName(a.Role).Grants(enum.PermissionKeyUserReadPrivate)
}

// denyPrivate is ADM-6: refuses with PERMISSION_REQUIRED and writes permission_denied.
func (s *Service) denyPrivate(ctx context.Context, a reqctx.Admin, operation string) error {
	err := s.Audit.Write(ctx, audit.Event{
		ID: ids.New(), ActorID: a.AdminID, Action: model.AuditActionPermissionDenied, EntityType: model.AuditEntityAdminAccount,
		EntityID: a.AdminID, RequestID: reqctx.RequestID(ctx), CreatedAt: s.Clock.Now(),
		AfterState: map[string]any{"operation": operation, "required": []string{string(enum.PermissionKeyUserReadPrivate)}},
		ActorIP: reqctx.ClientFrom(ctx).IP, UserAgent: reqctx.ClientFrom(ctx).UserAgent,
	})
	if err != nil {
		s.Log.WarnContext(ctx, "users: permission_denied not audited", "err", err)
	}
	return model.ErrPermissionRequired
}

func isDeleted(u *model.User) bool { return u.DeletedAt != nil || u.Status == string(enum.MemberStatusDeleted) }

// AdminUsers is ADM-8..10: newest first, cursor paged.
func (s *Service) AdminUsers(ctx context.Context, f AdminUsersFilter) (paging.Page[AdminUserListItem], error) {
	admin, private := canSeePrivate(ctx)
	q := AdminUserQuery{Status: f.Status, Limit: f.Page.Size() + 1}
	if text := strings.TrimSpace(f.Query); text != "" {
		switch {
		case strings.Contains(text, "@"):
			if !private {
				return paging.Page[AdminUserListItem]{}, s.denyPrivate(ctx, admin, "adminUsers.searchByEmail")
			}
			q.Email = strings.ToLower(text)
		case ids.Valid(text):
			id := strings.ToLower(text)
			q.IDs = []string{id}
			if reported, ok, err := s.AdminIndex.ReportedUserOf(ctx, id); err != nil {
				return paging.Page[AdminUserListItem]{}, err
			} else if ok {
				q.IDs = append(q.IDs, reported)
			}
		default:
			q.FirstNamePrefix = text
			if private {
				subjectIDs, err := s.Store.UserIDsBySubject(ctx, text)
				if err != nil {
					return paging.Page[AdminUserListItem]{}, err
				}
				q.OrIDs = subjectIDs
			}
		}
	}
	switch f.Tier {
	case "":
	case string(enum.SubscriptionTierFree):
		paid, err := s.AdminIndex.PaidUserIDs(ctx, "")
		if err != nil {
			return paging.Page[AdminUserListItem]{}, err
		}
		q.NotIn = append(q.NotIn, paid)
	default:
		tier, err := s.AdminIndex.PaidUserIDs(ctx, f.Tier)
		if err != nil {
			return paging.Page[AdminUserListItem]{}, err
		}
		q.In = append(q.In, tier)
	}
	flagged, err := s.AdminIndex.FlaggedUserIDs(ctx)
	if err != nil {
		return paging.Page[AdminUserListItem]{}, err
	}
	reported, err := s.AdminIndex.OpenReportedUserIDs(ctx)
	if err != nil {
		return paging.Page[AdminUserListItem]{}, err
	}
	addSet := func(want *bool, set []string) {
		if want == nil {
			return
		}
		if *want {
			q.In = append(q.In, set)
		} else {
			q.NotIn = append(q.NotIn, set)
		}
	}
	addSet(f.Flagged, flagged)
	addSet(f.HasOpenReport, reported)
	if f.Page.After != "" {
		var c struct {
			ID string `json:"id"`
		}
		if err := paging.Decode(f.Page.After, &c); err != nil {
			return paging.Page[AdminUserListItem]{}, err
		}
		q.AfterID = c.ID
	}
	rows, err := s.Store.SearchUsers(ctx, q)
	if err != nil {
		return paging.Page[AdminUserListItem]{}, err
	}
	items := make([]AdminUserListItem, len(rows))
	for i := range rows {
		u := &rows[i]
		item := AdminUserListItem{
			ID: u.ID, Status: u.Status, Deleted: isDeleted(u), CreatedAt: u.CreatedAt,
			Flagged: slices.Contains(flagged, u.ID), HasOpenReport: slices.Contains(reported, u.ID),
		}
		if !item.Deleted {
			item.FirstName = u.FirstName
			email := u.Email
			if !private {
				email = MaskEmail(email)
			}
			item.Email = &email
		}
		items[i] = item
	}
	return paging.Build(items, f.Page, func(r AdminUserListItem) any { return map[string]string{"id": r.ID} })
}

// AdminUser is the member detail (ADM-10..19): the users sections here, the rest from AdminSections.
func (s *Service) AdminUser(ctx context.Context, id string) (port.AdminUserDetail, error) {
	_, private := canSeePrivate(ctx)
	u, err := s.Store.FindUser(ctx, id)
	if err != nil {
		return port.AdminUserDetail{}, err
	}
	if u == nil || u.IsDemo {
		return port.AdminUserDetail{}, model.ErrAdminUserNotFound
	}
	deleted := isDeleted(u)
	mask := func(e *string) *string {
		if e == nil || private {
			return e
		}
		m := MaskEmail(*e)
		return &m
	}
	d := port.AdminUserDetail{
		ID: u.ID,
		Account: port.AdminAccountInfo{
			Status: u.Status, SuspendedUntil: u.SuspendedUntil, CreatedAt: u.CreatedAt, LastActiveAt: u.LastActiveAt,
			DeletedAt: u.DeletedAt, PurgeAfter: u.PurgeAfter, SignInMethods: []port.AdminSignInMethod{},
		},
		Profile:           port.AdminProfileInfo{Interests: []string{}},
		Photos:            []port.AdminPhotoInfo{},
		Subscription:      port.AdminSubscriptionInfo{Tier: string(enum.SubscriptionTierFree)},
		ReportsReceived:   []port.AdminReportInfo{},
		ReportsMade:       []port.AdminReportInfo{},
		Flags:             []port.AdminFlagInfo{},
		Sanctions:         []port.AdminSanction{},
		ModerationHistory: []port.AdminModerationEvent{},
		Sessions:          []port.AdminSessionInfo{},
	}
	if !deleted {
		email := u.Email
		d.Account.Email = mask(&email)
		identities, err := s.Store.ListIdentities(ctx, id)
		if err != nil {
			return port.AdminUserDetail{}, err
		}
		for _, i := range identities {
			d.Account.SignInMethods = append(d.Account.SignInMethods, port.AdminSignInMethod{Provider: i.Provider, Email: mask(i.Email), CreatedAt: i.CreatedAt})
		}
		d.Profile.FirstName, d.Profile.Gender = u.FirstName, u.Gender
		locale := u.Locale
		d.Profile.Locale = &locale
		if u.Birthday != nil {
			age := ageOn(*u.Birthday, s.Clock.Now())
			d.Profile.Age = &age
			if private {
				d.Profile.Birthday = dateOnly(u.Birthday)
			}
		}
	}
	if private {
		sessions, err := s.Store.ActiveSessions(ctx, id, s.Clock.Now())
		if err != nil {
			return port.AdminUserDetail{}, err
		}
		for _, r := range sessions {
			d.Sessions = append(d.Sessions, port.AdminSessionInfo{
				ID: r.ID, DeviceName: r.DeviceName, Platform: r.Platform, AppVersion: r.AppVersion, IP: r.IP,
				LastUsedAt: r.LastUsedAt, CreatedAt: r.CreatedAt,
			})
		}
	}
	for _, section := range s.AdminSections {
		if err := section.FillAdminUserDetail(ctx, id, private, deleted, &d); err != nil {
			return port.AdminUserDetail{}, err
		}
	}
	if d.Discovery != nil {
		d.Discovery.InterestedIn = append([]string{}, u.InterestedIn...)
		d.Discovery.Paused = u.Status == string(enum.MemberStatusPaused)
	}
	return d, nil
}
