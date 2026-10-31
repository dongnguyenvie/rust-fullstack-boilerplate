package http

import (
	"time"

	"api/internal/enum"
	"api/module/chats/biz"
)

// ConversationPath is the conversation of an operation.
type ConversationPath struct {
	ConversationID string `path:"conversationId" format:"uuid"`
}

// ChatMessage is a message as one member sees it.
type ChatMessage struct {
	ID              string              `json:"id"`
	ConversationID  string              `json:"conversationId"`
	SenderID        string              `json:"senderId"`
	Kind            enum.MessageKind    `json:"kind" enum:"TEXT,PHOTO"`
	Text            *string             `json:"text" doc:"Null on other kinds and once unsent (CHA-91)"`
	PhotoURL        *string             `json:"photoUrl" doc:"Short-lived signed URL of a photo message"`
	UnsentAt        *time.Time          `json:"unsentAt" doc:"CHA-91: set when the sender unsent it; the content fields are then empty"`
	UnsendableUntil *time.Time          `json:"unsendableUntil" doc:"CHA-90: own messages only, until when unsendMessage is accepted"`
	Mine            bool                `json:"mine" doc:"True when the viewer sent it"`
	Status          *enum.MessageStatus `json:"status" enum:"SENDING,SENT,READ" doc:"CHA-11, only on the viewer's own messages"`
	ClientMessageID string              `json:"clientMessageId"`
	CreatedAt       time.Time           `json:"createdAt"`
}

func chatMessageOf(m biz.MessageView) ChatMessage {
	return ChatMessage{
		ID: m.ID, ConversationID: m.ConversationID, SenderID: m.SenderID, Kind: m.Kind, Text: m.Text,
		PhotoURL: m.PhotoURL, UnsentAt: m.UnsentAt, UnsendableUntil: m.UnsendableUntil, Mine: m.Mine, Status: m.Status,
		ClientMessageID: m.ClientMessageID, CreatedAt: m.CreatedAt,
	}
}

func chatMessagePtrOf(m *biz.MessageView) *ChatMessage {
	if m == nil {
		return nil
	}
	out := chatMessageOf(*m)
	return &out
}

// ChatMessageOutputBody is the body of sendMessage and unsendMessage.
type ChatMessageOutputBody struct {
	Message ChatMessage `json:"message"`
}

// ChatConversation is one conversation in the list or the chat header.
type ChatConversation struct {
	ID                     string             `json:"id"`
	OtherUserID            string             `json:"otherUserId"`
	Other                  *biz.MemberSummary `json:"other" doc:"Null when the other member is not visible right now (CHA-25)"`
	LastMessage            *ChatMessage       `json:"lastMessage"`
	LastMessageAt          *time.Time         `json:"lastMessageAt"`
	UnreadCount            int                `json:"unreadCount" doc:"CHA-20"`
	OtherLastReadMessageID *string            `json:"otherLastReadMessageId" doc:"The other member's read position, for read ticks (CHA-17)"`
	CreatedAt              time.Time          `json:"createdAt"`
}

func chatConversationOf(c biz.ConversationView) ChatConversation {
	return ChatConversation{
		ID: c.ID, OtherUserID: c.OtherUserID, Other: c.Other, LastMessage: chatMessagePtrOf(c.LastMessage),
		LastMessageAt: c.LastMessageAt, UnreadCount: c.UnreadCount, OtherLastReadMessageID: c.OtherLastReadMessageID,
		CreatedAt: c.CreatedAt,
	}
}

// ChatReadReceipt is a member's read position (CHA-17).
type ChatReadReceipt struct {
	ConversationID    string     `json:"conversationId"`
	UserID            string     `json:"userId"`
	LastReadMessageID *string    `json:"lastReadMessageId"`
	LastReadAt        *time.Time `json:"lastReadAt"`
}

func chatReadReceiptOf(r biz.ReadReceipt) ChatReadReceipt {
	return ChatReadReceipt{ConversationID: r.ConversationID, UserID: r.UserID, LastReadMessageID: r.LastReadMessageID, LastReadAt: r.LastReadAt}
}

// ChatOkOutputBody is the body of setTyping and setConversationViewing.
type ChatOkOutputBody struct {
	Ok bool `json:"ok"`
}

// CreateChatUploadInput is the input of createChatPhotoUpload.
type CreateChatUploadInput struct {
	Body struct {
		ContentType string `json:"contentType" doc:"image/jpeg, image/png, image/heic (CHA-7)"`
		SizeBytes   int    `json:"sizeBytes" minimum:"1" doc:"At most 10 MB"`
	}
}

// ChatUploadSlot is a private presigned PUT for a chat photo.
type ChatUploadSlot struct {
	UploadID  string    `json:"uploadId" doc:"Pass to sendMessage as photoUploadId"`
	UploadURL string    `json:"uploadUrl"`
	ExpiresAt time.Time `json:"expiresAt"`
}

func chatUploadSlotOf(s biz.UploadSlot) ChatUploadSlot {
	return ChatUploadSlot{UploadID: s.UploadID, UploadURL: s.UploadURL, ExpiresAt: s.ExpiresAt}
}
