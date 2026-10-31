package model

import "time"

// Boost is one spent Boost (DIS-100..105), table boosts.
type Boost struct {
	ID            string     `gorm:"column:id;primaryKey"`
	UserID        string     `gorm:"column:user_id"`
	Source        string     `gorm:"column:source"`
	Period        string     `gorm:"column:period"`
	StartsAt      time.Time  `gorm:"column:starts_at"`
	EndsAt        time.Time  `gorm:"column:ends_at"`
	Views         int        `gorm:"column:views"`
	SummarySeenAt *time.Time `gorm:"column:summary_seen_at"`
	CreatedAt     time.Time  `gorm:"column:created_at"`
}

// TableName is the table of Boost.
func (Boost) TableName() string { return "boosts" }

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
