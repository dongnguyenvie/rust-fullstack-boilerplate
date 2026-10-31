package http

import (
	"time"

	"api/module/safety/biz"
)

// SafetyOKOutput is the body of blockUser, reportUser and removeAllContactBlocks.
type SafetyOKOutput struct {
	OK bool `json:"ok"`
}

// ContactBlockSummary is SAF-55.
type ContactBlockSummary struct {
	Count         int        `json:"count"`
	SyncedAt      *time.Time `json:"syncedAt"`
	PepperVersion *string    `json:"pepperVersion"`
}

// ContactBlockSummaryOutput is the body of contactBlocks and syncContactBlocks.
type ContactBlockSummaryOutput struct {
	Summary ContactBlockSummary `json:"summary"`
}

func contactBlockSummaryOf(s biz.ContactBlockSummary) ContactBlockSummaryOutput {
	return ContactBlockSummaryOutput{Summary: ContactBlockSummary{Count: s.Count, SyncedAt: s.SyncedAt, PepperVersion: s.PepperVersion}}
}
