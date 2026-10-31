package http

import (
	"time"

	"api/module/auth/biz"
	"api/module/auth/port"
)

// ConsentInput is the Terms and Privacy versions the member accepted.
type ConsentInput struct {
	TermsVersion   string `json:"termsVersion" maxLength:"32"`
	PrivacyVersion string `json:"privacyVersion" maxLength:"32"`
}

func (c *ConsentInput) versions() *biz.ConsentVersions {
	if c == nil {
		return nil
	}
	return &biz.ConsentVersions{TermsVersion: c.TermsVersion, PrivacyVersion: c.PrivacyVersion}
}

// OtpChallenge is an issued code.
type OtpChallenge struct {
	ChallengeID       string    `json:"challengeId"`
	ResendAvailableAt time.Time `json:"resendAvailableAt"`
}

func challengeOf(c port.OtpChallenge) OtpChallenge {
	return OtpChallenge{ChallengeID: c.ChallengeID, ResendAvailableAt: c.ResendAvailableAt}
}

// SessionOutputBody is a new or refreshed session.
type SessionOutputBody struct {
	Session port.AuthPayload `json:"session"`
}

func sessionBodyOf(p port.AuthPayload) SessionOutputBody { return SessionOutputBody{Session: p} }

// OkOutput is a plain acknowledgement. Its body is the unnamed struct the users module's
// acknowledgement is too, so both share one OpenAPI schema named OkOutputBody (D9.1).
type OkOutput struct {
	Body struct {
		Ok bool `json:"ok"`
	}
}

func okOutput(v bool, err error) (*OkOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &OkOutput{}
	out.Body.Ok = v
	return out, nil
}

// VerifyOtpInput signs in with a code; consent is required when the code creates an account (ACC-25).
type VerifyOtpInput struct {
	ChallengeID string           `json:"challengeId" format:"uuid"`
	Code        string           `json:"code" maxLength:"16"`
	Consent     *ConsentInput    `json:"consent,omitempty"`
	Device      port.DeviceInput `json:"device"`
}
