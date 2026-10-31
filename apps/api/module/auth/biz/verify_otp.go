package biz

import "context"

// VerifyOtp checks a code of one kind and burns the challenge (ACC-152). The users module's change
// flows call it through the port: a challenge of the other kind answers OTP_EXPIRED, the same as
// sign-in.
type VerifyOtp struct{ otp otp }

// NewVerifyOtp returns the use case.
func NewVerifyOtp(d Deps) *VerifyOtp { return &VerifyOtp{otp: otp{d}} }

// Email returns the verified email of an email challenge.
func (u *VerifyOtp) Email(ctx context.Context, challengeID, code string) (string, error) {
	return u.otp.verify(ctx, otpKindEmail, challengeID, code)
}

// Phone returns the verified E.164 number of a phone challenge.
func (u *VerifyOtp) Phone(ctx context.Context, challengeID, code string) (string, error) {
	return u.otp.verify(ctx, otpKindPhone, challengeID, code)
}
