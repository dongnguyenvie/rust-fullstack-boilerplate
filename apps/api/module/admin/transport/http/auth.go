package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/admin/biz"
)

type signInBody struct {
	Email    string `json:"email" format:"email" maxLength:"254"`
	Password string `json:"password" minLength:"1" maxLength:"256"`
}

type challengeBody struct {
	ChallengeID string `json:"challengeId" minLength:"1" doc:"From signIn"`
}

type codeBody struct {
	ChallengeID string `json:"challengeId" minLength:"1" doc:"From signIn"`
	Code        string `json:"code" minLength:"6" maxLength:"16" doc:"Authenticator code, or a recovery code"`
}

type refreshBody struct {
	RefreshToken string `json:"refreshToken" minLength:"1"`
}

type changePasswordBody struct {
	CurrentPassword string `json:"currentPassword" minLength:"1" maxLength:"256"`
	NewPassword     string `json:"newPassword" minLength:"12" maxLength:"256"`
}

type meOutput struct {
	Admin biz.Me `json:"admin"`
}

func (h *Handler) registerAuth(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "adminSignIn", Method: http.MethodPost, Path: "/admin/auth/sign-in", Tags: []string{tagAuth},
		Summary:     "Staff sign-in, step 1: email and password",
		Description: "Returns a five-minute challenge for the TOTP step (or for enrolment on the first sign-in).",
		Middlewares: h.limit(api, "sign-in", 10),
	}, func(ctx context.Context, in *struct{ Body signInBody }) (*output[biz.SignInResult], error) {
		return wrap(h.Auth.SignIn(ctx, in.Body.Email, in.Body.Password))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminVerifyTotp", Method: http.MethodPost, Path: "/admin/auth/totp/verify", Tags: []string{tagAuth},
		Summary:     "Staff sign-in, step 2: authenticator or recovery code",
		Middlewares: h.limit(api, "verify-totp", 10),
	}, func(ctx context.Context, in *struct{ Body codeBody }) (*output[biz.Session], error) {
		return wrap(h.Auth.VerifyTotp(ctx, in.Body.ChallengeID, in.Body.Code))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminSetupTotp", Method: http.MethodPost, Path: "/admin/auth/totp/setup", Tags: []string{tagAuth},
		Summary:     "First sign-in: the otpauth URI to scan",
		Middlewares: h.limit(api, "totp-setup", 10),
	}, func(ctx context.Context, in *struct{ Body challengeBody }) (*output[biz.TotpSetup], error) {
		return wrap(h.Auth.TotpSetup(ctx, in.Body.ChallengeID))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminConfirmTotp", Method: http.MethodPost, Path: "/admin/auth/totp/confirm", Tags: []string{tagAuth},
		Summary:     "First sign-in: confirms the authenticator",
		Description: "Returns the session and the recovery codes (shown once).",
		Middlewares: h.limit(api, "totp-confirm", 10),
	}, func(ctx context.Context, in *struct{ Body codeBody }) (*output[biz.Session], error) {
		return wrap(h.Auth.TotpConfirm(ctx, in.Body.ChallengeID, in.Body.Code))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminRefresh", Method: http.MethodPost, Path: "/admin/auth/refresh", Tags: []string{tagAuth},
		Summary:     "Rotate the refresh token (the session end does not move)",
		Middlewares: h.limit(api, "refresh", 30),
	}, func(ctx context.Context, in *struct{ Body refreshBody }) (*output[biz.Session], error) {
		return wrap(h.Auth.Refresh(ctx, in.Body.RefreshToken))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminSignOut", Method: http.MethodPost, Path: "/admin/auth/sign-out", Tags: []string{tagAuth},
		Summary: "End the current session", Security: middleware.AdminSecurity, Middlewares: h.signedIn(api),
	}, func(ctx context.Context, _ *struct{}) (*output[OK], error) {
		a, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		if err := h.Auth.SignOut(ctx, a); err != nil {
			return nil, err
		}
		return ok(), nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminChangePassword", Method: http.MethodPost, Path: "/admin/auth/change-password", Tags: []string{tagAuth},
		Summary:     "Change the password; ends every other session",
		Security:    middleware.AdminSecurity,
		Middlewares: h.signedIn(api),
	}, func(ctx context.Context, in *struct{ Body changePasswordBody }) (*output[OK], error) {
		a, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		if err := h.Auth.ChangePassword(ctx, a, in.Body.CurrentPassword, in.Body.NewPassword); err != nil {
			return nil, err
		}
		return ok(), nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminMe", Method: http.MethodGet, Path: "/admin/me", Tags: []string{tagAuth},
		Summary:     "Role and permissions for the UI; the server checks every call regardless",
		Security:    middleware.AdminSecurity,
		Middlewares: h.signedIn(api),
	}, func(ctx context.Context, _ *struct{}) (*output[meOutput], error) {
		a, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		me, err := h.Auth.Me(ctx, a.AdminID)
		return wrap(meOutput{Admin: me}, err)
	})
}
