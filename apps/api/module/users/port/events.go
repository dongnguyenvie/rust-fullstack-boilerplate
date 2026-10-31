package port

import "api/module/users/model"

// Topics of the users module other modules listen to (ENG-91, ENG-475); their payload is
// {"userId"}.
const (
	TopicDeleted   = model.TopicDeleted
	TopicRestored  = model.TopicRestored
	TopicPurged    = model.TopicPurged
	TopicOnboarded = model.TopicOnboarded
)
