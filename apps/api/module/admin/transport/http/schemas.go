package http

import (
	"time"

	"api/internal/enum"
	"api/module/admin/biz"
)

// OK is the body of a command that returns nothing.
type OK struct {
	OK bool `json:"ok"`
}

// Me is the signed-in admin as the console needs it.
type Me struct {
	ID                 string   `json:"id"`
	Email              string   `json:"email"`
	Role               string   `json:"role"`
	Permissions        []string `json:"permissions" doc:"resource:verb keys the role grants; the server decides, the UI only hides"`
	TotpEnabled        bool     `json:"totpEnabled"`
	MustChangePassword bool     `json:"mustChangePassword"`
}

func meOf(m biz.Me) Me {
	return Me{
		ID: m.ID, Email: m.Email, Role: m.Role, Permissions: m.Permissions,
		TotpEnabled: m.TotpEnabled, MustChangePassword: m.MustChangePassword,
	}
}

// Session is an access token with its refresh token.
type Session struct {
	AccessToken           string    `json:"accessToken"`
	AccessTokenExpiresAt  time.Time `json:"accessTokenExpiresAt"`
	RefreshToken          string    `json:"refreshToken"`
	RefreshTokenExpiresAt time.Time `json:"refreshTokenExpiresAt" doc:"Absolute end of the session (12 h after sign-in)"`
	Admin                 Me        `json:"admin"`
	RecoveryCodes         []string  `json:"recoveryCodes,omitempty" doc:"Shown once, only when the authenticator was just confirmed"`
}

func sessionOf(s biz.Session) Session {
	return Session{
		AccessToken: s.AccessToken, AccessTokenExpiresAt: s.AccessTokenExpiresAt,
		RefreshToken: s.RefreshToken, RefreshTokenExpiresAt: s.RefreshTokenExpiresAt,
		Admin: meOf(s.Admin), RecoveryCodes: s.RecoveryCodes,
	}
}

type challengeBody struct {
	ChallengeID string `json:"challengeId" minLength:"1" doc:"From signIn"`
}

type codeBody struct {
	ChallengeID string `json:"challengeId" minLength:"1" doc:"From signIn"`
	Code        string `json:"code" minLength:"6" maxLength:"16" doc:"Authenticator code, or a recovery code"`
}

// Account is a staff account as the console lists it.
type Account struct {
	ID                 string           `json:"id"`
	Email              string           `json:"email"`
	Role               enum.RoleName    `json:"role"`
	Status             enum.AdminStatus `json:"status"`
	TotpEnabled        bool             `json:"totpEnabled"`
	MustChangePassword bool             `json:"mustChangePassword"`
	LockedUntil        *time.Time       `json:"lockedUntil"`
	LastSignInAt       *time.Time       `json:"lastSignInAt"`
	CreatedAt          time.Time        `json:"createdAt"`
}

func accountOf(a biz.Account) Account {
	return Account{
		ID: a.ID, Email: a.Email, Role: a.Role, Status: a.Status, TotpEnabled: a.TotpEnabled,
		MustChangePassword: a.MustChangePassword, LockedUntil: a.LockedUntil, LastSignInAt: a.LastSignInAt,
		CreatedAt: a.CreatedAt,
	}
}

type accountPath struct {
	ID string `path:"id" format:"uuid"`
}
