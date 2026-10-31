package port

import "context"

// Viewer is where the viewing member is and the locale they read in.
type Viewer struct {
	Lat, Lng *float64
	// Locale is "en" when the account has none.
	Locale string
}

// ProfilesReads answers the profiles module's member reads.
type ProfilesReads interface {
	// Visible are the accounts among ids whose profile others may open (ACTIVE, PAUSED, HIDDEN),
	// one query, in no set order.
	Visible(ctx context.Context, ids []string) ([]Account, error)
	// Viewer is the viewing member's location and locale.
	Viewer(ctx context.Context, id string) (Viewer, error)
}
