package port

import "api/module/chats/model"

// Topics of the chats module other modules listen to (ENG-91, ENG-475).
const (
	TopicMessageSent  = model.TopicMessageSent
	TopicPhotoPending = model.TopicPhotoPending
	// TopicCallRinging and TopicCallMissed are no longer published: calls are out of chats.
	// TODO(BP-1.11): drop with the call notifications of the notifications module.
	TopicCallRinging = "chats.callRinging"
	TopicCallMissed  = "chats.callMissed"
)

// TopicChatConversationOpened is model.TopicChatConversationOpened, for the modules that listen to it.
const TopicChatConversationOpened = model.TopicChatConversationOpened

// ChatConversationOpenedEvent is the payload of TopicChatConversationOpened.
type ChatConversationOpenedEvent = model.ChatConversationOpenedEvent
