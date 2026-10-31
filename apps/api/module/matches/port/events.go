package port

import "api/module/matches/model"

// Topics of the matches module other modules listen to (ENG-91, ENG-475).
const (
	TopicCreated   = model.TopicCreated
	TopicUnmatched = model.TopicUnmatched
	TopicExtended  = model.TopicExtended
)
