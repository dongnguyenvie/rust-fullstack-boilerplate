package http

import (
	"time"

	"api/common/paging"
	"api/component/screening"
	"api/internal/enum"
	"api/module/moderation/biz"
	screeningbiz "api/module/moderation/screening/biz"
	verificationbiz "api/module/moderation/verification/biz"
)

// PhotoItem is a screening in the photo queue (MOD-14, MOD-74).
type PhotoItem struct {
	ID              string                  `json:"id"`
	Kind            enum.PhotoReviewKind    `json:"kind" enum:"PROFILE,CHAT,VIDEO"`
	Status          enum.PhotoReviewStatus  `json:"status" enum:"SCREENING,NEEDS_REVIEW,APPROVED,REJECTED"`
	Priority        enum.ModerationPriority `json:"priority" enum:"NORMAL,URGENT"`
	PhotoID         *string                 `json:"photoId"`
	MessageID       *string                 `json:"messageId"`
	VideoID         *string                 `json:"videoId"`
	UserID          string                  `json:"userId"`
	Provider        string                  `json:"provider"`
	Labels          []screening.Label       `json:"labels"`
	TopConfidence   *float64                `json:"topConfidence"`
	Reason          *string                 `json:"reason"`
	FaceCount       *int                    `json:"faceCount"`
	ImageURL        string                  `json:"imageUrl" doc:"Signed URL; the clip for kind VIDEO"`
	OwnerRejections int                     `json:"ownerRejections"`
	ReviewedBy      *string                 `json:"reviewedBy"`
	ReviewedAt      *time.Time              `json:"reviewedAt"`
	CreatedAt       time.Time               `json:"createdAt"`
	Claim           *biz.Claim              `json:"claim"`
}

func photoItemOf(v screeningbiz.PhotoView) PhotoItem {
	return PhotoItem{
		ID: v.ID, Kind: v.Kind, Status: v.Status, Priority: v.Priority, PhotoID: v.PhotoID, MessageID: v.MessageID, VideoID: v.VideoID,
		UserID: v.UserID, Provider: v.Provider, Labels: v.Labels, TopConfidence: v.TopConfidence, Reason: v.Reason, FaceCount: v.FaceCount,
		ImageURL: v.ImageURL, OwnerRejections: v.OwnerRejections, ReviewedBy: v.ReviewedBy, ReviewedAt: v.ReviewedAt, CreatedAt: v.CreatedAt,
		Claim: v.Claim,
	}
}

// MyVerification is the member's state (MOD-63).
type MyVerification struct {
	Status       enum.MemberVerificationStatus `json:"status" enum:"NONE,PENDING,APPROVED,REJECTED"`
	Badge        bool                          `json:"badge" doc:"The badge shows on the card right now (PRO-131)"`
	VerifiedAt   *time.Time                    `json:"verifiedAt"`
	Reason       *string                       `json:"reason" doc:"Reason key of the last rejection while it is the latest outcome"`
	AttemptsLeft int                           `json:"attemptsLeft"`
}

// VerificationOutput is the body of myVerification and submitVerification.
type VerificationOutput struct {
	Verification MyVerification `json:"verification"`
}

func verificationOutputOf(v verificationbiz.VerificationState) VerificationOutput {
	return VerificationOutput{Verification: MyVerification{
		Status: v.Status, Badge: v.Badge, VerifiedAt: v.VerifiedAt, Reason: v.Reason, AttemptsLeft: v.AttemptsLeft,
	}}
}

// VerificationPhoto is a reference photo shown next to the selfie.
type VerificationPhoto struct {
	ID  string `json:"id"`
	URL string `json:"url"`
}

// VerificationItem is a request in the admin queue (MOD-64).
type VerificationItem struct {
	ID                 string                   `json:"id"`
	UserID             string                   `json:"userId"`
	UserName           *string                  `json:"userName"`
	Pose               enum.VerificationPose    `json:"pose" enum:"PEACE_SIGN,THUMBS_UP,HAND_ON_CHIN,WAVE,TOUCH_NOSE,COVER_ONE_EYE"`
	SelfieURL          *string                  `json:"selfieUrl"`
	Photos             []VerificationPhoto      `json:"photos"`
	PreviousRejections int                      `json:"previousRejections"`
	Provider           *string                  `json:"provider"`
	Similarity         *float64                 `json:"similarity"`
	Method             *enum.VerificationMethod `json:"method" enum:"MANUAL,AUTOMATIC"`
	Status             string                   `json:"status"`
	Reason             *string                  `json:"reason"`
	SubmittedAt        *time.Time               `json:"submittedAt"`
	DecidedAt          *time.Time               `json:"decidedAt"`
	Claim              *biz.Claim               `json:"claim"`
}

func verificationItemOf(v verificationbiz.RequestView) VerificationItem {
	photos := make([]VerificationPhoto, len(v.Photos))
	for i, p := range v.Photos {
		photos[i] = VerificationPhoto{ID: p.ID, URL: p.URL}
	}
	return VerificationItem{
		ID: v.ID, UserID: v.UserID, UserName: v.UserName, Pose: v.Pose, SelfieURL: v.SelfieURL, Photos: photos,
		PreviousRejections: v.PreviousRejections, Provider: v.Provider, Similarity: v.Similarity, Method: v.Method,
		Status: v.Status, Reason: v.Reason, SubmittedAt: v.SubmittedAt, DecidedAt: v.DecidedAt, Claim: v.Claim,
	}
}

// mapPage maps the rows of a use case's page to their wire struct.
func mapPage[T, W any](p paging.Page[T], of func(T) W) paging.Page[W] {
	out := paging.Page[W]{Data: make([]W, len(p.Data)), PageInfo: p.PageInfo}
	for i, v := range p.Data {
		out.Data[i] = of(v)
	}
	return out
}
