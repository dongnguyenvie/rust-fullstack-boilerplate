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
	// In and NotIn are id sets every row must (not) belong to (tier, flagged, open report).
	In      [][]string
	NotIn   [][]string
	AfterID string
	Limit   int
}

// AdminStore is the member search, the users sections of the detail and the member metrics.
type AdminStore interface {
	SearchUsers(ctx context.Context, q AdminUserQuery) ([]model.User, error)
	UserIDsBySubject(ctx context.Context, subject string) ([]string, error)
	ActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error)
	MemberMetrics(ctx context.Context, day adminport.MetricDay, snapshots bool) ([]adminport.MetricValue, error)
}

// AdminUserIndex answers the search filters and list marks other modules own (ADM-8, ADM-9).
// Moderation, safety and subscriptions provide it (HF-3).
type AdminUserIndex interface {
	// ReportedUserOf returns the reported member of a report id (search by report id).
	ReportedUserOf(ctx context.Context, reportID string) (string, bool, error)
	// PaidUserIDs are members with an active or grace entitlement of tier; "" is any paid tier.
	PaidUserIDs(ctx context.Context, tier enum.SubscriptionTier) ([]string, error)
	// FlaggedUserIDs are members with an unresolved automatic flag.
	FlaggedUserIDs(ctx context.Context) ([]string, error)
	// OpenReportedUserIDs are members with an open report against them.
	OpenReportedUserIDs(ctx context.Context) ([]string, error)
}

// MaskEmail is `ab***@example.com`: enough to recognise an address, not to read it.
func MaskEmail(email string) string {
	local, domain, _ := strings.Cut(email, "@")
	return local[:min(2, len(local))] + "***@" + domain
}

// denyPrivate is ADM-6: refuses with PERMISSION_REQUIRED and writes permission_denied.
func (s *Service) denyPrivate(ctx context.Context, operation string) error {
	a, _ := reqctx.AdminFrom(ctx)
	c := reqctx.ClientFrom(ctx)
	err := s.Audit.Write(ctx, audit.Event{
		ID: ids.New(), ActorID: a.AdminID, Action: model.AuditActionPermissionDenied, EntityType: model.AuditEntityAdminAccount,
		EntityID: a.AdminID, RequestID: reqctx.RequestID(ctx), CreatedAt: s.Clock.Now(), ActorIP: c.IP, UserAgent: c.UserAgent,
		AfterState: map[string]any{"operation": operation, "required": []string{string(enum.PermissionKeyUserReadPrivate)}},
	})
	if err != nil {
		s.Log.WarnContext(ctx, "users: permission_denied not audited", "err", err)
	}
	return model.ErrPermissionRequired
}

func isDeleted(u *model.User) bool {
	return u.DeletedAt != nil || u.Status == string(enum.MemberStatusDeleted)
}

// Search implements adminport.UserDirectory (ADM-8..10): member id, report id, first name
// prefix; email and provider subject need user:read_private. Newest first, cursor paged.
func (s *Service) Search(ctx context.Context, f adminport.UserSearch) (paging.Page[adminport.UserListItem], error) {
	empty := paging.Page[adminport.UserListItem]{}
	q := AdminUserQuery{Status: string(f.Status), Limit: f.Page.Size() + 1}
	if text := strings.TrimSpace(f.Query); text != "" {
		switch {
		case strings.Contains(text, "@"):
			if !f.CanSeePrivate {
				return empty, s.denyPrivate(ctx, "adminUsers.searchByEmail")
			}
			q.Email = strings.ToLower(text)
		case ids.Valid(text):
			id := strings.ToLower(text)
			q.IDs = []string{id}
			reported, ok, err := s.AdminIndex.ReportedUserOf(ctx, id)
			if err != nil {
				return empty, err
			}
			if ok {
				q.IDs = append(q.IDs, reported)
			}
		default:
			q.FirstNamePrefix = text
			if f.CanSeePrivate {
				subjectIDs, err := s.Store.UserIDsBySubject(ctx, text)
				if err != nil {
					return empty, err
				}
				q.OrIDs = subjectIDs
			}
		}
	}
	switch f.Tier {
	case "":
	case enum.SubscriptionTierFree:
		paid, err := s.AdminIndex.PaidUserIDs(ctx, "")
		if err != nil {
			return empty, err
		}
		q.NotIn = append(q.NotIn, paid)
	default:
		tier, err := s.AdminIndex.PaidUserIDs(ctx, f.Tier)
		if err != nil {
			return empty, err
		}
		q.In = append(q.In, tier)
	}
	flagged, err := s.AdminIndex.FlaggedUserIDs(ctx)
	if err != nil {
		return empty, err
	}
	reported, err := s.AdminIndex.OpenReportedUserIDs(ctx)
	if err != nil {
		return empty, err
	}
	for _, c := range []struct {
		want *bool
		set  []string
	}{{f.Flagged, flagged}, {f.HasOpenReport, reported}} {
		switch {
		case c.want == nil:
		case *c.want:
			q.In = append(q.In, c.set)
		default:
			q.NotIn = append(q.NotIn, c.set)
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
	rows, err := s.Store.SearchUsers(ctx, q)
	if err != nil {
		return empty, err
	}
	items := make([]adminport.UserListItem, len(rows))
	for i := range rows {
		u := &rows[i]
		item := adminport.UserListItem{
			ID: u.ID, Status: enum.MemberStatus(u.Status), Deleted: isDeleted(u), CreatedAt: u.CreatedAt,
			Flagged: slices.Contains(flagged, u.ID), HasOpenReport: slices.Contains(reported, u.ID),
		}
		// ADM-10: a deleted account shows no content, only its moderation history.
		if !item.Deleted {
			item.FirstName = u.FirstName
			email := u.Email
			if !f.CanSeePrivate {
				email = MaskEmail(email)
			}
			item.Email = &email
		}
		items[i] = item
	}
	return paging.Build(items, f.Page, func(r adminport.UserListItem) any { return map[string]string{"id": r.ID} })
}

// Exists implements adminport.UserDirectory: a real (non-demo) member.
func (s *Service) Exists(ctx context.Context, userID string) (bool, error) {
	if !ids.Valid(userID) {
		return false, nil
	}
	u, err := s.Store.FindUser(ctx, userID)
	return err == nil && u != nil && !u.IsDemo, err
}

// AdminSignInMethod is one identity; email masked without user:read_private.
type AdminSignInMethod struct {
	Provider  string    `json:"provider"`
	Email     *string   `json:"email"`
	CreatedAt time.Time `json:"createdAt"`
}

// AdminAccountInfo is the `account` section of the member detail.
type AdminAccountInfo struct {
	Status         string              `json:"status"`
	SuspendedUntil *time.Time          `json:"suspendedUntil"`
	CreatedAt      time.Time           `json:"createdAt"`
	LastActiveAt   *time.Time          `json:"lastActiveAt" doc:"The throttled activity stamp (DIS-80)"`
	DeletedAt      *time.Time          `json:"deletedAt"`
	PurgeAfter     *time.Time          `json:"purgeAfter"`
	Email          *string             `json:"email"`
	SignInMethods  []AdminSignInMethod `json:"signInMethods"`
}

// AdminMemberInfo is the `member` section: the onboarding basics of the users row (the profile
// module adds bio, job title and interests in its own section).
type AdminMemberInfo struct {
	FirstName    *string  `json:"firstName"`
	Age          *int     `json:"age"`
	Birthday     *string  `json:"birthday" doc:"user:read_private only"`
	Gender       *string  `json:"gender"`
	Locale       *string  `json:"locale"`
	InterestedIn []string `json:"interestedIn"`
	Paused       bool     `json:"paused"`
}

// AdminSessionInfo is one active session (`sessions` section, user:read_private only).
type AdminSessionInfo struct {
	ID         string    `json:"id"`
	DeviceName *string   `json:"deviceName"`
	Platform   string    `json:"platform"`
	AppVersion *string   `json:"appVersion"`
	IP         *string   `json:"ip"`
	LastUsedAt time.Time `json:"lastUsedAt"`
	CreatedAt  time.Time `json:"createdAt"`
}

func maskOf(canSeePrivate bool) func(*string) *string {
	return func(e *string) *string {
		if e == nil || canSeePrivate {
			return e
		}
		m := MaskEmail(*e)
		return &m
	}
}

// AdminAccount is the `account` section.
func (s *Service) AdminAccount(ctx context.Context, userID string, canSeePrivate bool) (any, error) {
	u, err := s.Store.FindUser(ctx, userID)
	if err != nil || u == nil {
		return nil, err
	}
	info := AdminAccountInfo{
		Status: u.Status, SuspendedUntil: u.SuspendedUntil, CreatedAt: u.CreatedAt, LastActiveAt: u.LastActiveAt,
		DeletedAt: u.DeletedAt, PurgeAfter: u.PurgeAfter, SignInMethods: []AdminSignInMethod{},
	}
	if isDeleted(u) {
		return info, nil
	}
	mask := maskOf(canSeePrivate)
	email := u.Email
	info.Email = mask(&email)
	identities, err := s.Store.ListIdentities(ctx, userID)
	if err != nil {
		return nil, err
	}
	for _, i := range identities {
		info.SignInMethods = append(info.SignInMethods, AdminSignInMethod{Provider: i.Provider, Email: mask(i.Email), CreatedAt: i.CreatedAt})
	}
	return info, nil
}

// AdminMember is the `member` section; empty for a deleted account (ADM-10).
func (s *Service) AdminMember(ctx context.Context, userID string, canSeePrivate bool) (any, error) {
	u, err := s.Store.FindUser(ctx, userID)
	if err != nil || u == nil {
		return nil, err
	}
	info := AdminMemberInfo{InterestedIn: []string{}}
	if isDeleted(u) {
		return info, nil
	}
	locale := u.Locale
	info.FirstName, info.Gender, info.Locale = u.FirstName, u.Gender, &locale
	info.InterestedIn = append(info.InterestedIn, u.InterestedIn...)
	info.Paused = u.Status == string(enum.MemberStatusPaused)
	if u.Birthday != nil {
		age := ageOn(*u.Birthday, s.Clock.Now())
		info.Age = &age
		if canSeePrivate {
			info.Birthday = dateOnly(u.Birthday)
		}
	}
	return info, nil
}

// AdminSessions is the `sessions` section: the active sessions, empty without user:read_private.
func (s *Service) AdminSessions(ctx context.Context, userID string, canSeePrivate bool) (any, error) {
	out := []AdminSessionInfo{}
	if !canSeePrivate {
		return out, nil
	}
	rows, err := s.Store.ActiveSessions(ctx, userID, s.Clock.Now())
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		out = append(out, AdminSessionInfo{
			ID: r.ID, DeviceName: r.DeviceName, Platform: r.Platform, AppVersion: r.AppVersion, IP: r.IP,
			LastUsedAt: r.LastUsedAt, CreatedAt: r.CreatedAt,
		})
	}
	return out, nil
}

// MemberMetrics are the users metrics of the dashboard (ADM-40..42): DAU / WAU / MAU (snapshots,
// DAU also per platform), sign-ups (also per first-session platform), onboarding completions.
func (s *Service) MemberMetrics(ctx context.Context, day adminport.MetricDay, snapshots bool) ([]adminport.MetricValue, error) {
	return s.Store.MemberMetrics(ctx, day, snapshots)
}
