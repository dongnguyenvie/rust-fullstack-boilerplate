package port

import "api/module/auth/model"

// Topics of the auth module other modules listen to (ENG-91, ENG-475).
const (
	TopicSignedOut           = model.TopicSignedOut
	TopicSignedOutEverywhere = model.TopicSignedOutEverywhere
	TopicSignedUp            = model.TopicSignedUp
)
