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
