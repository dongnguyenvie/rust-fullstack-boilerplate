package model

import "time"

// Swipe is one swipe (DIS-25), table swipes.
type Swipe struct {
	ID              string    `gorm:"column:id;primaryKey"`
	SwiperID        string    `gorm:"column:swiper_id"`
	TargetID        string    `gorm:"column:target_id"`
	Action          string    `gorm:"column:action"`
	IsPriority      bool      `gorm:"column:is_priority"`
	SuperLikeSource *string   `gorm:"column:super_like_source"`
	CreatedAt       time.Time `gorm:"column:created_at"`
}

// TableName is the table of Swipe.
func (Swipe) TableName() string { return "swipes" }
