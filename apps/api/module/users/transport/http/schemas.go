package http

import (
	"time"

	"api/internal/enum"
	"api/module/users/biz"
)

// OnboardingStatus is ACC-180: NAME until the first name is saved, DONE after.
type OnboardingStatus struct {
	Completed bool                `json:"completed"`
	NextStep  enum.OnboardingStep `json:"nextStep"`
}

// MyAccount is the signed-in member's own account.
type MyAccount struct {
	ID                    string            `json:"id"`
	Email                 *string           `json:"email" doc:"Null for a member who signed up with a phone number only (ACC-152)"`
	Phone                 *string           `json:"phone"`
	Status                enum.MemberStatus `json:"status"`
	FirstName             *string           `json:"firstName"`
	TimeZone              string            `json:"timeZone"`
	Locale                enum.Locale       `json:"locale"`
	OnboardingCompletedAt *time.Time        `json:"onboardingCompletedAt"`
	Onboarding            OnboardingStatus  `json:"onboarding"`
}

func myAccountOf(m biz.Me) MyAccount {
	return MyAccount{
		ID: m.ID, Email: m.Email, Phone: m.Phone, Status: m.Status, FirstName: m.FirstName,
		TimeZone: m.TimeZone, Locale: m.Locale,
		OnboardingCompletedAt: m.OnboardingCompletedAt, Onboarding: OnboardingStatus{Completed: m.Onboarding.Completed, NextStep: m.Onboarding.NextStep},
	}
}

// MeOutputBody is the member's own account.
type MeOutputBody struct {
	MyAccount MyAccount `json:"me"`
}

func meBodyOf(m biz.Me) MeOutputBody { return MeOutputBody{MyAccount: myAccountOf(m)} }

// OkOutput is a plain acknowledgement.
type OkOutput struct {
	Body struct {
		Ok bool `json:"ok"`
	}
}

// MemberIdentity is one linked sign-in method.
type MemberIdentity struct {
	ID        string            `json:"id"`
	Provider  enum.AuthProvider `json:"provider"`
	Email     *string           `json:"email"`
	Phone     *string           `json:"phone" doc:"E.164, PHONE identity only"`
	CreatedAt time.Time         `json:"createdAt"`
}

func memberIdentityOf(i biz.MemberIdentity) MemberIdentity {
	return MemberIdentity{ID: i.ID, Provider: i.Provider, Email: i.Email, Phone: i.Phone, CreatedAt: i.CreatedAt}
}

// IdentityOutputBody is the linked identity.
type IdentityOutputBody struct {
	Identity MemberIdentity `json:"identity"`
}

// ContactChangeRequest is a pending change of email or phone.
type ContactChangeRequest struct {
	ResendAvailableAt time.Time `json:"resendAvailableAt"`
	ExpiresAt         time.Time `json:"expiresAt"`
}

// ContactChangeOutputBody is the pending change.
type ContactChangeOutputBody struct {
	Request ContactChangeRequest `json:"request"`
}

func contactChangeBodyOf(r biz.ContactChangeRequest) ContactChangeOutputBody {
	return ContactChangeOutputBody{Request: ContactChangeRequest{ResendAvailableAt: r.ResendAvailableAt, ExpiresAt: r.ExpiresAt}}
}

// DataExport is the member's export; the file key is never exposed.
type DataExport struct {
	ID          string                `json:"id"`
	Status      enum.DataExportStatus `json:"status"`
	RequestedAt time.Time             `json:"requestedAt"`
	ReadyAt     *time.Time            `json:"readyAt"`
	ExpiresAt   *time.Time            `json:"expiresAt"`
}

// DataExportOutputBody is the latest export, or null.
type DataExportOutputBody struct {
	DataExport *DataExport `json:"dataExport"`
}

func dataExportBodyOf(d *biz.DataExport) DataExportOutputBody {
	if d == nil {
		return DataExportOutputBody{}
	}
	return DataExportOutputBody{DataExport: &DataExport{
		ID: d.ID, Status: d.Status, RequestedAt: d.RequestedAt, ReadyAt: d.ReadyAt, ExpiresAt: d.ExpiresAt,
	}}
}

// MemberCard is one member of the directory (ACC-192).
type MemberCard struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	PhotoURL *string `json:"photoUrl" doc:"The first photo, or null"`
}

func memberCardOf(r biz.MemberDirectoryRow) MemberCard {
	return MemberCard{ID: r.ID, Name: r.Name, PhotoURL: r.PhotoURL}
}
