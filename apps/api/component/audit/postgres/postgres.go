// Package postgres writes audit events to the admin_audit_events table with GORM.
package postgres

import (
	"context"
	"encoding/json"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/common/ids"
	"api/common/reqctx"
	"api/component/audit"
	"api/component/crypto"
)

type row struct {
	ID            string `gorm:"primaryKey"`
	ActorID       *string
	Action        string
	EntityType    string
	EntityID      *string
	TargetUserID  *string
	RequestID     *string
	BeforeState   *string `gorm:"type:jsonb"`
	AfterState    *string `gorm:"type:jsonb"`
	ActorIPHash   *string `gorm:"column:actor_ip_hash"`
	UserAgentHash *string
	CreatedAt     time.Time
}

func (row) TableName() string { return "admin_audit_events" }

// Writer is the GORM audit.Writer. When ctx carries a transaction (dbtx) the row joins it, so a
// change and its audit row commit together; a failed write fails the transaction.
type Writer struct{ db *gorm.DB }

var _ audit.Writer = (*Writer)(nil)

// New returns a writer on db.
func New(db *gorm.DB) *Writer { return &Writer{db: db} }

func ptr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func hashed(s string) *string {
	if s == "" {
		return nil
	}
	h := crypto.SHA256Hex([]byte(s))
	return &h
}

func state(v any) (*string, error) {
	if v == nil {
		return nil, nil
	}
	raw, err := json.Marshal(v)
	if err != nil {
		return nil, err
	}
	s := string(raw)
	return &s, nil
}

// Write implements audit.Writer.
func (w *Writer) Write(ctx context.Context, e audit.Event) error {
	before, err := state(e.BeforeState)
	if err != nil {
		return err
	}
	after, err := state(e.AfterState)
	if err != nil {
		return err
	}
	if e.ID == "" {
		e.ID = ids.New()
	}
	if e.CreatedAt.IsZero() {
		e.CreatedAt = time.Now().UTC()
	}
	if e.RequestID == "" {
		e.RequestID = reqctx.RequestID(ctx)
	}
	return dbtx.Conn(ctx, w.db).Create(&row{
		ID: e.ID, ActorID: ptr(e.ActorID), Action: e.Action, EntityType: e.EntityType,
		EntityID: ptr(e.EntityID), TargetUserID: ptr(e.TargetUserID), RequestID: ptr(e.RequestID),
		BeforeState: before, AfterState: after,
		ActorIPHash: hashed(e.ActorIP), UserAgentHash: hashed(e.UserAgent), CreatedAt: e.CreatedAt,
	}).Error
}
