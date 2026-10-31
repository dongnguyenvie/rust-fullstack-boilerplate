package storage

import "gorm.io/gorm/clause"

// onConflictNothing skips rows that violate a unique index (ban list values, one appeal per action).
var onConflictNothing = clause.OnConflict{DoNothing: true}
