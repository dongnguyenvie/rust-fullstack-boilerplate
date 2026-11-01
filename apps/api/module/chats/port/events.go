package port

import "api/module/chats/model"

// Topics of the chats module other modules listen to (ENG-91, ENG-475).
const (
	TopicMessageSent  = model.TopicMessageSent
	TopicPhotoPending = model.TopicPhotoPending
)

// TopicChatConversationOpened is model.TopicChatConversationOpened, for the modules that listen to it.
const TopicChatConversationOpened = model.TopicChatConversationOpened

// ChatConversationOpenedEvent is the payload of TopicChatConversationOpened.
type ChatConversationOpenedEvent = model.ChatConversationOpenedEvent
