package biz

import "context"

// VerifyOtp checks a code of one kind and burns the challenge (ACC-152). The users module's change
// flows call it through the port: a challenge of the other kind answers OTP_EXPIRED, the same as
// sign-in. Run is the kind-less check kept for the auth test harness; nothing in production calls it.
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

// Run returns the verified subject (email or E.164) of a challenge of either kind.
func (u *VerifyOtp) Run(ctx context.Context, challengeID, code string) (string, error) {
	return u.otp.verify(ctx, "", challengeID, code)
}
