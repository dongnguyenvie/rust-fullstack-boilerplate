package model

// Jobs of the profiles module (ENG-483). The Spotify refresh runs on the housekeeping lane
// (housekeeping.profiles-spotify-refresh).
const (
	JobSpotifyRefresh      = "housekeeping.profiles-spotify-refresh"
	ScheduleSpotifyRefresh = "housekeeping-profiles-spotify-refresh"
	CronSpotifyRefresh     = "0 4 * * *"
)
