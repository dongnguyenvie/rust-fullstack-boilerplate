package http

import (
	"context"

	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/biz"
)

// MeOutput is the member's own account.
type MeOutput struct {
	Body struct {
		MyAccount biz.MyAccount `json:"me"`
	}
}

func me(m biz.MyAccount, err error) (*MeOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &MeOutput{}
	out.Body.MyAccount = m
	return out, nil
}

func (h *Handler) me(ctx context.Context, _ *struct{}) (*MeOutput, error) {
	return me(h.svc.MyAccount(ctx, userID(ctx)))
}

// UpdateOnboardingInput is partial: each step saves its own field (PRO-2). The birthday goes
// through confirmBirthday.
type UpdateOnboardingInput struct {
	FirstName    *string       `json:"firstName,omitempty" maxLength:"100"`
	Gender       *enum.Gender  `json:"gender,omitempty" enum:"WOMAN,MAN,NONBINARY"`
	InterestedIn []enum.Gender `json:"interestedIn,omitempty" minItems:"1" maxItems:"3" uniqueItems:"true" enum:"WOMAN,MAN,NONBINARY"`
}

func (h *Handler) updateOnboarding(ctx context.Context, in *struct{ Body UpdateOnboardingInput }) (*MeOutput, error) {
	b := in.Body
	return me(h.svc.UpdateOnboarding(ctx, userID(ctx), biz.OnboardingInput{FirstName: b.FirstName, Gender: b.Gender, InterestedIn: b.InterestedIn}))
}

// ConfirmBirthdayInput is a calendar date.
type ConfirmBirthdayInput struct {
	Birthday string `json:"birthday" format:"date" doc:"YYYY-MM-DD"`
}

func (h *Handler) confirmBirthday(ctx context.Context, in *struct{ Body ConfirmBirthdayInput }) (*MeOutput, error) {
	return me(h.svc.ConfirmBirthday(ctx, userID(ctx), in.Body.Birthday))
}

// UpdateLocationInput is the device position; timeZone is its IANA zone (PRO-12).
type UpdateLocationInput struct {
	Lat      float64 `json:"lat"`
	Lng      float64 `json:"lng"`
	TimeZone string  `json:"timeZone,omitempty" maxLength:"64"`
}

func (h *Handler) updateLocation(ctx context.Context, in *struct{ Body UpdateLocationInput }) (*MeOutput, error) {
	b := in.Body
	return me(h.svc.UpdateLocation(ctx, userID(ctx), biz.LocationInput{Lat: b.Lat, Lng: b.Lng, TimeZone: b.TimeZone}))
}

func (h *Handler) completeOnboarding(ctx context.Context, _ *struct{}) (*MeOutput, error) {
	return me(h.svc.CompleteOnboarding(ctx, userID(ctx)))
}

// UpdateLocaleInput is the UI and email language.
type UpdateLocaleInput struct {
	Locale enum.Locale `json:"locale" enum:"en,vi"`
}

func (h *Handler) updateLocale(ctx context.Context, in *struct{ Body UpdateLocaleInput }) (*MeOutput, error) {
	return me(h.svc.UpdateLocale(ctx, userID(ctx), in.Body.Locale))
}

// DeleteAccountInput carries the optional reason.
type DeleteAccountInput struct {
	Reason *string `json:"reason,omitempty" maxLength:"500"`
}

// DeleteAccountOutput says when the purge removes the data (ACC-61).
type DeleteAccountOutput struct {
	Body struct {
		Deletion biz.AccountDeletion `json:"deletion"`
	}
}

func (h *Handler) deleteAccount(ctx context.Context, in *struct{ Body DeleteAccountInput }) (*DeleteAccountOutput, error) {
	d, err := h.svc.DeleteAccount(ctx, userID(ctx), in.Body.Reason)
	if err != nil {
		return nil, err
	}
	out := &DeleteAccountOutput{}
	out.Body.Deletion = d
	return out, nil
}

// RestoreAccountInput is the token of extra.restoreToken in the ACCOUNT_PENDING_DELETION error.
type RestoreAccountInput struct {
	RestoreToken string               `json:"restoreToken" maxLength:"128"`
	Device       authport.DeviceInput `json:"device"`
}

// RestoreAccountOutput is the new session.
type RestoreAccountOutput struct {
	Body struct {
		Session authport.AuthPayload `json:"session"`
	}
}

func (h *Handler) restoreAccount(ctx context.Context, in *struct{ Body RestoreAccountInput }) (*RestoreAccountOutput, error) {
	p, err := h.svc.RestoreAccount(ctx, in.Body.RestoreToken, in.Body.Device, clientMeta(ctx))
	if err != nil {
		return nil, err
	}
	out := &RestoreAccountOutput{}
	out.Body.Session = p
	return out, nil
}

// DataExportOutput is the latest export, or null.
type DataExportOutput struct {
	Body struct {
		DataExport *biz.DataExport `json:"dataExport"`
	}
}

func dataExport(d *biz.DataExport, err error) (*DataExportOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &DataExportOutput{}
	out.Body.DataExport = d
	return out, nil
}

func (h *Handler) myDataExport(ctx context.Context, _ *struct{}) (*DataExportOutput, error) {
	return dataExport(h.svc.MyDataExport(ctx, userID(ctx)))
}

func (h *Handler) requestDataExport(ctx context.Context, _ *struct{}) (*DataExportOutput, error) {
	return dataExport(h.svc.RequestDataExport(ctx, userID(ctx)))
}

// DownloadDataExportOutput is a storage URL valid 5 minutes (ACC-143).
type DownloadDataExportOutput struct {
	Body struct {
		URL string `json:"url"`
	}
}

func (h *Handler) downloadDataExport(ctx context.Context, in *struct {
	ID string `path:"id"`
}) (*DownloadDataExportOutput, error) {
	url, err := h.svc.DownloadDataExport(ctx, userID(ctx), in.ID)
	if err != nil {
		return nil, err
	}
	out := &DownloadDataExportOutput{}
	out.Body.URL = url
	return out, nil
}
