package http

import (
	"time"

	"api/internal/enum"
	"api/module/support/biz"
)

// SupportRequest is a support request as clients see it.
type SupportRequest struct {
	ID              string                    `json:"id"`
	UserID          *string                   `json:"userId"`
	Email           *string                   `json:"email"`
	AccountEmail    *string                   `json:"accountEmail" doc:"Admin only: the signed-in requester's account email"`
	MemberFirstName *string                   `json:"memberFirstName" doc:"Admin only"`
	Category        enum.SupportCategory      `json:"category" enum:"ACCOUNT,BILLING,SAFETY,BUG,FEEDBACK,OTHER"`
	Message         string                    `json:"message"`
	AppVersion      *string                   `json:"appVersion"`
	Platform        *string                   `json:"platform"`
	Locale          *string                   `json:"locale"`
	Status          enum.SupportRequestStatus `json:"status" enum:"OPEN,CLOSED"`
	AdminNote       *string                   `json:"adminNote"`
	AttachmentURL   *string                   `json:"attachmentUrl" doc:"Signed read URL of the screenshot (10 minutes)"`
	ClosedAt        *time.Time                `json:"closedAt"`
	CreatedAt       time.Time                 `json:"createdAt"`
}

func requestOf(r biz.Row) SupportRequest {
	return SupportRequest{
		ID: r.ID, UserID: r.UserID, Email: r.Email, AccountEmail: r.Member.Email, MemberFirstName: r.Member.FirstName,
		Category: r.Category, Message: r.Message, AppVersion: r.AppVersion, Platform: r.Platform, Locale: r.Locale,
		Status: r.Status, AdminNote: r.AdminNote, AttachmentURL: r.AttachmentURL, ClosedAt: r.ClosedAt, CreatedAt: r.CreatedAt,
	}
}

// SupportFile is a screenshot upload file.
type SupportFile struct {
	ID          string               `json:"id"`
	FeatureType enum.FileFeatureType `json:"featureType"`
	Status      enum.FileStatus      `json:"status"`
}

// SubmitSupportRequestOutputBody is the response of submitSupportRequest.
type SubmitSupportRequestOutputBody struct {
	Request SupportRequest `json:"request"`
}

// AdminSupportRequestOutputBody is the response of adminSupportRequest and adminCloseSupportRequest.
type AdminSupportRequestOutputBody struct {
	Request SupportRequest `json:"request"`
}

type requestPath struct {
	ID string `path:"id" format:"uuid"`
}
