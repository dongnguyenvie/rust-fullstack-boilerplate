package biz

import (
	"context"

	"api/internal/enum"
	"api/module/auth/port"
)

// VerifyPhoneOtp signs in with an SMS code (ACC-152).
type VerifyPhoneOtp struct {
	signer signer
	otp    otp
}

// NewVerifyPhoneOtp returns the use case.
func NewVerifyPhoneOtp(store SignInStore, d Deps) *VerifyPhoneOtp {
	return &VerifyPhoneOtp{signer: newSigner(store, d), otp: otp{d}}
}

// Run checks the code and signs the member in.
func (u *VerifyPhoneOtp) Run(ctx context.Context, challengeID, code string, sc SignInContext) (port.AuthPayload, error) {
	phone, err := u.otp.verify(ctx, otpKindPhone, challengeID, code)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return u.signer.signIn(ctx, verifiedSignIn{provider: enum.AuthProviderPhone, subject: phone}, sc, false)
}
