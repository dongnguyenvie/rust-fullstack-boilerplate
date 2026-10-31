package http

import (
	"context"
	"time"

	adminport "api/module/admin/port"
	"api/module/users/biz"
)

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

func adminAccountOf(i *biz.AdminAccountInfo) AdminAccountInfo {
	methods := make([]AdminSignInMethod, len(i.SignInMethods))
	for k, m := range i.SignInMethods {
		methods[k] = AdminSignInMethod{Provider: m.Provider, Email: m.Email, CreatedAt: m.CreatedAt}
	}
	return AdminAccountInfo{
		Status: i.Status, SuspendedUntil: i.SuspendedUntil, CreatedAt: i.CreatedAt, LastActiveAt: i.LastActiveAt,
		DeletedAt: i.DeletedAt, PurgeAfter: i.PurgeAfter, Email: i.Email, SignInMethods: methods,
	}
}

func adminMemberOf(i *biz.AdminMemberInfo) AdminMemberInfo {
	return AdminMemberInfo{
		FirstName: i.FirstName, Age: i.Age, Birthday: i.Birthday, Gender: i.Gender, Locale: i.Locale,
		InterestedIn: i.InterestedIn, Paused: i.Paused,
	}
}

func adminSessionsOf(rows []biz.AdminSessionInfo) []AdminSessionInfo {
	out := make([]AdminSessionInfo, len(rows))
	for i, r := range rows {
		out[i] = AdminSessionInfo{
			ID: r.ID, DeviceName: r.DeviceName, Platform: r.Platform, AppVersion: r.AppVersion, IP: r.IP,
			LastUsedAt: r.LastUsedAt, CreatedAt: r.CreatedAt,
		}
	}
	return out
}

// section is one users section of the admin member detail.
type section struct {
	name  string
	shape any
	load  func(ctx context.Context, userID string, canSeePrivate bool) (any, error)
}

func (s section) Name() string { return s.name }

func (s section) Shape() any { return s.shape }

func (s section) Load(ctx context.Context, userID string, canSeePrivate bool) (any, error) {
	return s.load(ctx, userID, canSeePrivate)
}

// DetailSections are the users sections of the admin member detail (admin.WithUserDetailSections);
// a member that does not exist has no section (nil).
func DetailSections(store biz.Store, d biz.Deps) []adminport.UserDetailSection {
	account, member, sessions := biz.NewAdminAccount(store, d), biz.NewAdminMember(store, d), biz.NewAdminSessions(d)
	return []adminport.UserDetailSection{
		section{name: "account", shape: AdminAccountInfo{}, load: func(ctx context.Context, id string, priv bool) (any, error) {
			i, err := account.Run(ctx, id, priv)
			if err != nil || i == nil {
				return nil, err
			}
			return adminAccountOf(i), nil
		}},
		section{name: "member", shape: AdminMemberInfo{}, load: func(ctx context.Context, id string, priv bool) (any, error) {
			i, err := member.Run(ctx, id, priv)
			if err != nil || i == nil {
				return nil, err
			}
			return adminMemberOf(i), nil
		}},
		section{name: "sessions", shape: []AdminSessionInfo{}, load: func(ctx context.Context, id string, priv bool) (any, error) {
			rows, err := sessions.Run(ctx, id, priv)
			if err != nil {
				return nil, err
			}
			return adminSessionsOf(rows), nil
		}},
	}
}
