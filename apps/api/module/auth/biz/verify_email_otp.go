package biz

import (
	"context"

	"api/internal/enum"
	"api/module/auth/port"
)

// VerifyEmailOtp signs in with an email code.
type VerifyEmailOtp struct {
	signer signer
	otp    otp
}

// NewVerifyEmailOtp returns the use case.
func NewVerifyEmailOtp(store SignInStore, d Deps) *VerifyEmailOtp {
	return &VerifyEmailOtp{signer: newSigner(store, d), otp: otp{d}}
}

// Run checks the code and signs the member in.
func (u *VerifyEmailOtp) Run(ctx context.Context, challengeID, code string, sc SignInContext) (port.AuthPayload, error) {
	email, err := u.otp.verify(ctx, otpKindEmail, challengeID, code)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return u.signer.signIn(ctx, verifiedSignIn{provider: enum.AuthProviderEmail, subject: email, email: &email, emailVerified: true}, sc, false)
}
