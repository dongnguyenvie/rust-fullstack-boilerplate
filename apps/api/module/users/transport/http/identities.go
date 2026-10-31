package http

import (
	"context"

	"api/internal/enum"
	"api/module/users/biz"
)

// MyIdentitiesOutput lists the sign-in methods, oldest first.
type MyIdentitiesOutput struct {
	Body struct {
		Identities []biz.MemberIdentity `json:"identities"`
	}
}

func (h *Handler) myIdentities(ctx context.Context, _ *struct{}) (*MyIdentitiesOutput, error) {
	rows, err := h.svc.MyIdentities(ctx, userID(ctx))
	if err != nil {
		return nil, err
	}
	out := &MyIdentitiesOutput{}
	out.Body.Identities = rows
	return out, nil
}

// IdentityOutput is the linked identity.
type IdentityOutput struct {
	Body struct {
		Identity biz.MemberIdentity `json:"identity"`
	}
}

func identity(i biz.MemberIdentity, err error) (*IdentityOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &IdentityOutput{}
	out.Body.Identity = i
	return out, nil
}

// LinkGoogleIdentityInput is a Google id token.
type LinkGoogleIdentityInput struct {
	IDToken string `json:"idToken"`
}

func (h *Handler) linkGoogle(ctx context.Context, in *struct{ Body LinkGoogleIdentityInput }) (*IdentityOutput, error) {
	return identity(h.svc.LinkGoogleIdentity(ctx, userID(ctx), in.Body.IDToken))
}

// LinkFacebookIdentityInput is a Graph access token or a Limited Login token with its nonce.
type LinkFacebookIdentityInput struct {
	Token string                 `json:"token" maxLength:"4096"`
	Kind  enum.FacebookTokenKind `json:"kind" enum:"ACCESS_TOKEN,LIMITED_LOGIN"`
	Nonce string                 `json:"nonce,omitempty" maxLength:"128"`
}

func (h *Handler) linkFacebook(ctx context.Context, in *struct{ Body LinkFacebookIdentityInput }) (*IdentityOutput, error) {
	b := in.Body
	return identity(h.svc.LinkFacebookIdentity(ctx, userID(ctx), b.Token, b.Kind, b.Nonce))
}

// LinkAppleIdentityInput is an Apple identity token.
type LinkAppleIdentityInput struct {
	IdentityToken     string `json:"identityToken"`
	RawNonce          string `json:"rawNonce"`
	AuthorizationCode string `json:"authorizationCode,omitempty" maxLength:"512"`
}

func (h *Handler) linkApple(ctx context.Context, in *struct{ Body LinkAppleIdentityInput }) (*IdentityOutput, error) {
	b := in.Body
	return identity(h.svc.LinkAppleIdentity(ctx, userID(ctx), b.IdentityToken, b.RawNonce, b.AuthorizationCode))
}

func (h *Handler) unlinkIdentity(ctx context.Context, in *struct {
	ID string `path:"id" format:"uuid"`
}) (*OkOutput, error) {
	if err := h.svc.UnlinkIdentity(ctx, userID(ctx), in.ID); err != nil {
		return nil, err
	}
	out := &OkOutput{}
	out.Body.Ok = true
	return out, nil
}

// ContactChangeOutput is the pending change.
type ContactChangeOutput struct {
	Body struct {
		Request biz.ContactChangeRequest `json:"request"`
	}
}

func contactChange(r biz.ContactChangeRequest, err error) (*ContactChangeOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &ContactChangeOutput{}
	out.Body.Request = r
	return out, nil
}

// RequestEmailChangeInput is the new address; locale is the OTP mail's language (default: mine).
type RequestEmailChangeInput struct {
	NewEmail string       `json:"newEmail" maxLength:"320"`
	Locale   *enum.Locale `json:"locale,omitempty" enum:"en,vi"`
}

func (h *Handler) requestEmailChange(ctx context.Context, in *struct{ Body RequestEmailChangeInput }) (*ContactChangeOutput, error) {
	return contactChange(h.svc.RequestEmailChange(ctx, userID(ctx), in.Body.NewEmail, in.Body.Locale, clientMeta(ctx).IP))
}

// ConfirmCodeInput is the 6-digit code.
type ConfirmCodeInput struct {
	Code string `json:"code" pattern:"^\\s*\\d{6}\\s*$"`
}

// ConfirmEmailChangeOutput is the new email.
type ConfirmEmailChangeOutput struct {
	Body struct {
		Email string `json:"email"`
	}
}

func (h *Handler) confirmEmailChange(ctx context.Context, in *struct{ Body ConfirmCodeInput }) (*ConfirmEmailChangeOutput, error) {
	email, err := h.svc.ConfirmEmailChange(ctx, userID(ctx), in.Body.Code)
	if err != nil {
		return nil, err
	}
	out := &ConfirmEmailChangeOutput{}
	out.Body.Email = email
	return out, nil
}

// RequestPhoneChangeInput is the new number; country is used when it has no `+`.
type RequestPhoneChangeInput struct {
	NewPhone string       `json:"newPhone" maxLength:"32"`
	Country  string       `json:"country,omitempty" minLength:"2" maxLength:"2"`
	Locale   *enum.Locale `json:"locale,omitempty" enum:"en,vi"`
}

func (h *Handler) requestPhoneChange(ctx context.Context, in *struct{ Body RequestPhoneChangeInput }) (*ContactChangeOutput, error) {
	b := in.Body
	return contactChange(h.svc.RequestPhoneChange(ctx, userID(ctx), b.NewPhone, b.Country, b.Locale, clientMeta(ctx).IP))
}

// ConfirmPhoneChangeOutput is the new number in E.164.
type ConfirmPhoneChangeOutput struct {
	Body struct {
		Phone string `json:"phone"`
	}
}

func (h *Handler) confirmPhoneChange(ctx context.Context, in *struct{ Body ConfirmCodeInput }) (*ConfirmPhoneChangeOutput, error) {
	phone, err := h.svc.ConfirmPhoneChange(ctx, userID(ctx), in.Body.Code)
	if err != nil {
		return nil, err
	}
	out := &ConfirmPhoneChangeOutput{}
	out.Body.Phone = phone
	return out, nil
}
