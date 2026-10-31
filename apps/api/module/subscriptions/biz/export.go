package biz

import "time"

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
