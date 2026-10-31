package model

import "time"

// SwipeRewind is one undone swipe (DIS-50), table swipe_rewinds.
type SwipeRewind struct {
	ID        string    `gorm:"column:id;primaryKey"`
	SwipeID   string    `gorm:"column:swipe_id"`
	SwiperID  string    `gorm:"column:swiper_id"`
	TargetID  string    `gorm:"column:target_id"`
	Action    string    `gorm:"column:action"`
	SwipedAt  time.Time `gorm:"column:swiped_at"`
	UndoneAt  time.Time `gorm:"column:undone_at"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName is the table of SwipeRewind.
func (SwipeRewind) TableName() string { return "swipe_rewinds" }
