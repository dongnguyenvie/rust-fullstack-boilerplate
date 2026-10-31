package model

import (
	"time"

	"github.com/lib/pq"
)

// Profile is a row of `profiles`, keyed by the member (PRO-30..38, PRO-80, DIS-82..90). The
// lifestyle columns hold the enum strings; nil is "prefer not to say" (PRO-82).
type Profile struct {
	UserID             string         `gorm:"column:user_id;primaryKey"`
	Bio                *string        `gorm:"column:bio"`
	JobTitle           *string        `gorm:"column:job_title"`
	Company            *string        `gorm:"column:company"`
	School             *string        `gorm:"column:school"`
	HeightCm           *int           `gorm:"column:height_cm"`
	LookingFor         *string        `gorm:"column:looking_for"`
	Interests          pq.StringArray `gorm:"column:interests;type:text[]"`
	Smoking            *string        `gorm:"column:smoking"`
	Drinking           *string        `gorm:"column:drinking"`
	Workout            *string        `gorm:"column:workout"`
	Pets               *string        `gorm:"column:pets"`
	Diet               *string        `gorm:"column:diet"`
	Zodiac             *string        `gorm:"column:zodiac"`
	Religion           *string        `gorm:"column:religion"`
	ShowGender         bool           `gorm:"column:show_gender"`
	ShowRecentlyActive bool           `gorm:"column:show_recently_active"`
	HideAge            bool           `gorm:"column:hide_age"`
	HideDistance       bool           `gorm:"column:hide_distance"`
	Incognito          bool           `gorm:"column:incognito"`
	PausedAt           *time.Time     `gorm:"column:paused_at"`
	VerifiedAt         *time.Time     `gorm:"column:verified_at"`
	VerifiedPhotoIDs   pq.StringArray `gorm:"column:verified_photo_ids;type:text[]"`
	CreatedAt          time.Time      `gorm:"column:created_at"`
	UpdatedAt          time.Time      `gorm:"column:updated_at"`
}

// TableName is the table of Profile.
func (Profile) TableName() string { return "profiles" }

// NewProfile is a profile row with the column defaults.
func NewProfile(userID string, now time.Time) Profile {
	return Profile{
		UserID: userID, Interests: pq.StringArray{}, VerifiedPhotoIDs: pq.StringArray{},
		ShowGender: true, ShowRecentlyActive: true, CreatedAt: now, UpdatedAt: now,
	}
}
