package biz

import (
	"context"
	"time"
)

// ExportTransaction is one store subscription in subscriptions.json (ACC-141).
type ExportTransaction struct {
	Store       string     `json:"store"`
	ProductID   string     `json:"productId"`
	Environment string     `json:"environment"`
	PurchasedAt time.Time  `json:"purchasedAt"`
	ExpiresAt   time.Time  `json:"expiresAt"`
	AutoRenew   bool       `json:"autoRenew"`
	Status      string     `json:"status"`
	RevokedAt   *time.Time `json:"revokedAt"`
}

// ExportEntitlement is one granted plan.
type ExportEntitlement struct {
	Plan      string    `json:"plan"`
	StartsAt  time.Time `json:"startsAt"`
	ExpiresAt time.Time `json:"expiresAt"`
	Status    string    `json:"status"`
}

// Export is subscriptions.json.
type Export struct {
	Transactions []ExportTransaction `json:"transactions"`
	Entitlements []ExportEntitlement `json:"entitlements"`
}

// ExportStore is what the export needs from storage.
type ExportStore interface {
	// Export lists the member's store transactions and entitlements, oldest first.
	Export(ctx context.Context, userID string) (Export, error)
}

// BuildExport is ACC-141: the subscriptions part of the member's data export.
type BuildExport struct{ store ExportStore }

// NewBuildExport returns the use case.
func NewBuildExport(store ExportStore) *BuildExport { return &BuildExport{store: store} }

// Run is subscriptions.json of the member.
func (b *BuildExport) Run(ctx context.Context, userID string) (Export, error) {
	return b.store.Export(ctx, userID)
}
