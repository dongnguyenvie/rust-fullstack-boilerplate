// Code mirrored from packages/core/src/enums/support.enum.ts; keep the values in sync.

package enum

// SupportCategory mirrors SupportCategory (packages/core enums/support.enum.ts).
//
// APP-15: what the requester is writing about.
type SupportCategory string

// SupportCategory values.
const (
	SupportCategoryAccount  SupportCategory = "ACCOUNT"
	SupportCategoryBilling  SupportCategory = "BILLING"
	SupportCategorySafety   SupportCategory = "SAFETY"
	SupportCategoryBug      SupportCategory = "BUG"
	SupportCategoryFeedback SupportCategory = "FEEDBACK"
	SupportCategoryOther    SupportCategory = "OTHER"
)

// SupportCategoryValues lists every SupportCategory.
var SupportCategoryValues = []SupportCategory{SupportCategoryAccount, SupportCategoryBilling, SupportCategorySafety, SupportCategoryBug, SupportCategoryFeedback, SupportCategoryOther}

// SupportRequestStatus mirrors SupportRequestStatus (packages/core enums/support.enum.ts).
type SupportRequestStatus string

// SupportRequestStatus values.
const (
	SupportRequestStatusOpen   SupportRequestStatus = "OPEN"
	SupportRequestStatusClosed SupportRequestStatus = "CLOSED"
)

// SupportRequestStatusValues lists every SupportRequestStatus.
var SupportRequestStatusValues = []SupportRequestStatus{SupportRequestStatusOpen, SupportRequestStatusClosed}
