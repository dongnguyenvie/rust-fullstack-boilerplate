package model

import "time"

// Match is a mutual like (MAT-1..3), table matches. The pair is stored in id order (MAT-2).
type Match struct {
	ID            string     `gorm:"column:id;primaryKey"`
	UserLowID     string     `gorm:"column:user_low_id"`
	UserHighID    string     `gorm:"column:user_high_id"`
	CreatedAt     time.Time  `gorm:"column:created_at"`
	IsSuperLike   bool       `gorm:"column:is_super_like"`
	UnmatchedAt   *time.Time `gorm:"column:unmatched_at"`
	UnmatchedByID *string    `gorm:"column:unmatched_by_id"`
	EndedReason   *string    `gorm:"column:ended_reason"`
	SeenByLowAt   *time.Time `gorm:"column:seen_by_low_at"`
	SeenByHighAt  *time.Time `gorm:"column:seen_by_high_at"`
	ExpiresAt     *time.Time `gorm:"column:expires_at"`
	ExtendedAt    *time.Time `gorm:"column:extended_at"`
	ExtendedByID  *string    `gorm:"column:extended_by_id"`
	UpdatedAt     time.Time  `gorm:"column:updated_at"`
}

// TableName is the table of Match.
func (Match) TableName() string { return "matches" }

// Other is the member of the pair who is not viewerID.
func (m Match) Other(viewerID string) string {
	if m.UserLowID == viewerID {
		return m.UserHighID
	}
	return m.UserLowID
}

// IsNewFor is MAT-12: the viewer's own seen timestamp is still empty.
func (m Match) IsNewFor(viewerID string) bool {
	if m.UserLowID == viewerID {
		return m.SeenByLowAt == nil
	}
	return m.SeenByHighAt == nil
}

// CanExtend is MAT-64: one extend per match, before it is due.
func (m Match) CanExtend(now time.Time) bool {
	return m.UnmatchedAt == nil && m.ExtendedAt == nil && m.ExpiresAt != nil && m.ExpiresAt.After(now)
}

// OrderedPair is the pair in storage order (MAT-2).
func OrderedPair(a, b string) (low, high string) {
	if a < b {
		return a, b
	}
	return b, a
}
