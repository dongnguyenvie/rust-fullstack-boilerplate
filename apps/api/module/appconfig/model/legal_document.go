package model

import (
	"time"

	"api/internal/enum"
)

// LegalDocument is one published version of a document in one locale (table legal_documents).
type LegalDocument struct {
	ID            string `gorm:"primaryKey"`
	Type          enum.LegalDocumentType
	Locale        enum.Locale
	Version       string
	Content       string
	PublishedByID *string `gorm:"column:published_by_id"`
	PublishedAt   time.Time
	CreatedAt     time.Time
}

// TableName is the table of the entity.
func (LegalDocument) TableName() string { return "legal_documents" }
