package biz

import "context"

// VerifyOtp checks a code and burns the challenge; it is the port call of the users module's change
// and link flows, which bind the challenge id to the pending change of one kind, so it accepts
// either kind (sign-in checks its own kind).
type VerifyOtp struct{ otp otp }

// NewVerifyOtp returns the use case.
func NewVerifyOtp(d Deps) *VerifyOtp { return &VerifyOtp{otp: otp{d}} }

// Run returns the verified subject (email or E.164).
func (u *VerifyOtp) Run(ctx context.Context, challengeID, code string) (string, error) {
	return u.otp.verify(ctx, "", challengeID, code)
}
