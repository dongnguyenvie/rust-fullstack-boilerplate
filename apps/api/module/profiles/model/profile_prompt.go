package model

import "time"

// ProfilePrompt is one answered prompt (PRO-140..142), in display order.
type ProfilePrompt struct {
	ID        string    `gorm:"column:id;primaryKey"`
	UserID    string    `gorm:"column:user_id"`
	PromptKey string    `gorm:"column:prompt_key"`
	Answer    string    `gorm:"column:answer"`
	Position  int       `gorm:"column:position"`
	CreatedAt time.Time `gorm:"column:created_at"`
	UpdatedAt time.Time `gorm:"column:updated_at"`
}

// TableName is the table of ProfilePrompt.
func (ProfilePrompt) TableName() string { return "profile_prompts" }
