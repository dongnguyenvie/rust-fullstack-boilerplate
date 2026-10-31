package model

import "time"

// BalanceLedgerEntry is one movement of purchased Super Likes or Boosts (SUB-43), table
// balance_ledger_entries. Purchases and refunds are unique per (reason, store, transaction_id).
type BalanceLedgerEntry struct {
	ID            string    `gorm:"column:id;primaryKey"`
	UserID        string    `gorm:"column:user_id"`
	Kind          string    `gorm:"column:kind"`
	Reason        string    `gorm:"column:reason"`
	Delta         int       `gorm:"column:delta"`
	Store         *string   `gorm:"column:store"`
	TransactionID *string   `gorm:"column:transaction_id"`
	ProductID     *string   `gorm:"column:product_id"`
	Ref           *string   `gorm:"column:ref"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName is the table of BalanceLedgerEntry.
func (BalanceLedgerEntry) TableName() string { return "balance_ledger_entries" }
