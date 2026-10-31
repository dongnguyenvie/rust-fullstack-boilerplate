package port

import "api/module/chats/model"

// Topics of the chats module other modules listen to (ENG-91, ENG-475).
const (
	TopicMessageSent   = model.TopicMessageSent
	TopicSpamSuspected = model.TopicSpamSuspected
	TopicPhotoPending  = model.TopicPhotoPending
	TopicSentAnyway    = model.TopicSentAnyway
	TopicCallRinging   = model.TopicCallRinging
	TopicCallMissed    = model.TopicCallMissed
)
