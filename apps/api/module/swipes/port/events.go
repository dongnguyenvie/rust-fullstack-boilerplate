package port

import "api/module/swipes/model"

// Topics of the swipes module other modules listen to (ENG-91, ENG-475).
const (
	TopicLiked      = model.TopicLiked
	TopicSuperLiked = model.TopicSuperLiked
	TopicRewound    = model.TopicRewound
)
