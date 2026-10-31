package model

import "time"

// TopPick is one pick of a viewer's daily set (DIS-120), table top_picks.
type TopPick struct {
	ViewerID    string    `gorm:"column:viewer_id;primaryKey"`
	CandidateID string    `gorm:"column:candidate_id;primaryKey"`
	Rank        int       `gorm:"column:rank"`
	Score       float64   `gorm:"column:score"`
	CreatedAt   time.Time `gorm:"column:created_at"`
	ExpiresAt   time.Time `gorm:"column:expires_at"`
}

// TableName is the table of TopPick.
func (TopPick) TableName() string { return "top_picks" }
