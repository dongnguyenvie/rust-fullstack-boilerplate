// Package http is the REST operations of the chats module: one per former GraphQL query and
// mutation (same names), plus setConversationViewing, which replaces the viewing presence the
// typingChanged subscription kept, and matchConversation (the MAT-21 fields of a match).
package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/paging"
	"api/common/reqctx"
	"api/middleware"
	"api/module/chats/biz"
)

// Handler serves the chats operations.
type Handler struct {
	Svc    *biz.Service
	Guards *middleware.Guards
}

const tag = "chats"

func memberOf(ctx context.Context) (string, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return "", apperror.Unauthenticated("sign-in required")
	}
	return m.UserID, nil
}

// op registers a member operation of the module.
func op[I, O any](h *Handler, api huma.API, id, method, path, summary string, run func(ctx context.Context, userID string, in *I) (*O, error)) {
	huma.Register(api, huma.Operation{
		OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *I) (*O, error) {
		userID, err := memberOf(ctx)
		if err != nil {
			return nil, err
		}
		return run(ctx, userID, in)
	})
}

// Inputs and outputs.

// ConversationPath is the conversation of an operation.
type ConversationPath struct {
	ConversationID string `path:"conversationId" format:"uuid"`
}

// CallPath is the call of an operation.
type CallPath struct {
	CallID string `path:"callId" format:"uuid"`
}

// ConversationsInput is the input of conversations.
type ConversationsInput struct {
	First int    `query:"first" minimum:"1" maximum:"100" doc:"Page size, 30 by default"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

// ConversationsOutput is the output of conversations.
type ConversationsOutput struct {
	Body paging.Page[biz.ChatConversation]
}

// ChatConversationOutput is the output of conversation.
type ChatConversationOutput struct {
	Body struct {
		Conversation biz.ChatConversation `json:"conversation"`
	}
}

// MessagesInput is the input of messages.
type MessagesInput struct {
	ConversationPath
	First  int    `query:"first" minimum:"1" maximum:"100" doc:"Page size, 50 by default"`
	Before string `query:"before" format:"uuid" doc:"Message id: the page of messages older than it"`
	After  string `query:"after" format:"uuid" doc:"Message id: the page of messages newer than it (reconnect catch-up)"`
}

// MessagesOutput is the output of messages.
type MessagesOutput struct {
	Body paging.Page[biz.ChatMessage]
}

// UnreadSummaryOutput is the output of unreadSummary.
type UnreadSummaryOutput struct {
	Body biz.ChatUnreadSummary
}

// IcebreakersInput is the input of icebreakers.
type IcebreakersInput struct {
	ConversationPath
	Locale string `query:"locale" enum:"en,vi" doc:"The viewer's locale by default"`
}

// IcebreakersOutput is the output of icebreakers.
type IcebreakersOutput struct {
	Body struct {
		Icebreakers []biz.ChatIcebreaker `json:"icebreakers"`
	}
}

// TrendingGifsInput is the input of trendingGifs.
type TrendingGifsInput struct {
	First int    `query:"first" minimum:"1" maximum:"100" doc:"Page size, 24 by default, at most 50"`
	After string `query:"after" doc:"Opaque endCursor of the previous page"`
}

// SearchGifsInput is the input of searchGifs.
type SearchGifsInput struct {
	Query  string `query:"query" maxLength:"200" doc:"Empty is the trending list"`
	First  int    `query:"first" minimum:"1" maximum:"100" doc:"Page size, 24 by default, at most 50"`
	After  string `query:"after" doc:"Opaque endCursor of the previous page"`
	Locale string `query:"locale" enum:"en,vi"`
}

// GifsOutput is the output of trendingGifs and searchGifs.
type GifsOutput struct {
	Body paging.Page[biz.ChatGif]
}

// CreateChatUploadInput is the input of createChatPhotoUpload and createChatVoiceUpload.
type CreateChatUploadInput struct {
	Body struct {
		ContentType string `json:"contentType" doc:"Photo: image/jpeg, image/png, image/heic (CHA-7). Voice: audio/mp4, audio/aac, audio/webm (CHA-81)"`
		SizeBytes   int    `json:"sizeBytes" minimum:"1" doc:"Photo at most 10 MB, voice note at most 2 MB"`
	}
}

// CreateChatUploadOutput is the output of createChatPhotoUpload and createChatVoiceUpload.
type CreateChatUploadOutput struct {
	Body biz.ChatUploadSlot
}

// SendMessageInput is the input of sendMessage.
type SendMessageInput struct {
	ConversationPath
	Body struct {
		ClientMessageID string `json:"clientMessageId" minLength:"1" maxLength:"64" doc:"CHA-9: client-generated, the same on every retry"`
		Text            string `json:"text,omitempty" doc:"Text message; exactly one of text, photoUploadId, gifId and voiceUploadId. Length is checked after trimming (CHA-6)"`
		PhotoUploadID   string `json:"photoUploadId,omitempty" format:"uuid" doc:"A createChatPhotoUpload id, uploaded"`
		GifID           string `json:"gifId,omitempty" maxLength:"64" doc:"CHA-73: provider GIF id from trendingGifs / searchGifs"`
		VoiceUploadID   string `json:"voiceUploadId,omitempty" format:"uuid" doc:"CHA-82: a createChatVoiceUpload id, uploaded"`
		VoiceDurationMs int    `json:"voiceDurationMs,omitempty" doc:"CHA-80: required with voiceUploadId"`
		VoiceWaveform   []int  `json:"voiceWaveform,omitempty" maxItems:"200" doc:"CHA-83: up to 48 samples 0–100; clamped and trimmed by the server"`
		Confirmed       bool   `json:"confirmed,omitempty" doc:"CHA-60: Send anyway after CONFIRM_REQUIRED"`
	}
}

// ChatMessageOutput is the output of sendMessage and unsendMessage.
type ChatMessageOutput struct {
	Body struct {
		Message biz.ChatMessage `json:"message"`
	}
}

// UnsendMessageInput is the input of unsendMessage.
type UnsendMessageInput struct {
	MessageID string `path:"messageId" format:"uuid"`
}

// MarkConversationReadInput is the input of markConversationRead.
type MarkConversationReadInput struct {
	ConversationPath
	Body struct {
		MessageID string `json:"messageId" format:"uuid" doc:"The newest message the member has seen"`
	}
}

// MarkConversationReadOutput is the output of markConversationRead.
type MarkConversationReadOutput struct {
	Body struct {
		Receipt biz.ChatReadReceipt `json:"receipt"`
	}
}

// SetTypingInput is the input of setTyping.
type SetTypingInput struct {
	ConversationPath
	Body struct {
		IsTyping bool `json:"isTyping"`
	}
}

// SetConversationViewingInput is the input of setConversationViewing.
type SetConversationViewingInput struct {
	ConversationPath
	Body struct {
		Viewing bool `json:"viewing" doc:"true every 30 s while the conversation is open, false on leaving"`
	}
}

// ChatOkOutput is the output of setTyping, setConversationViewing and keepCallAlive.
type ChatOkOutput struct {
	Body struct {
		Ok bool `json:"ok"`
	}
}

// SetVideoCallsInput is the input of setVideoCalls.
type SetVideoCallsInput struct {
	ConversationPath
	Body struct {
		Enabled bool `json:"enabled"`
	}
}

// SetVideoCallsOutput is the output of setVideoCalls.
type SetVideoCallsOutput struct {
	Body struct {
		VideoCalls biz.ChatVideoCallSettings `json:"videoCalls"`
	}
}

// ChatCallOutput is the output of the call operations.
type ChatCallOutput struct {
	Body struct {
		Call biz.ChatCall `json:"call"`
	}
}

// ActiveChatCallOutput is the output of activeCall.
type ActiveChatCallOutput struct {
	Body struct {
		Call *biz.ChatCall `json:"call" doc:"Null when the member has no ringing or ongoing call"`
	}
}

// MatchConversationInput is the input of matchConversation.
type MatchConversationInput struct {
	MatchID string `path:"id" format:"uuid"`
}

// MatchConversationOutput is the output of matchConversation.
type MatchConversationOutput struct {
	Body biz.ChatMatchSummary
}

func ok() *ChatOkOutput {
	out := &ChatOkOutput{}
	out.Body.Ok = true
	return out
}

func message(m biz.ChatMessage, err error) (*ChatMessageOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &ChatMessageOutput{}
	out.Body.Message = m
	return out, nil
}

func call(c biz.ChatCall, err error) (*ChatCallOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &ChatCallOutput{}
	out.Body.Call = c
	return out, nil
}

func upload(slot biz.ChatUploadSlot, err error) (*CreateChatUploadOutput, error) {
	if err != nil {
		return nil, err
	}
	return &CreateChatUploadOutput{Body: slot}, nil
}

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	h.registerChats(api)
	h.registerCalls(api)
}

func (h *Handler) registerChats(api huma.API) {
	get, post, put := nethttp.MethodGet, nethttp.MethodPost, nethttp.MethodPut

	op(h, api, "conversations", get, "/conversations", "CHA-21..23: open conversations with a message, latest first",
		func(ctx context.Context, userID string, in *ConversationsInput) (*ConversationsOutput, error) {
			page, err := h.Svc.Conversations(ctx, userID, in.First, in.After)
			return &ConversationsOutput{Body: page}, err
		})
	op(h, api, "unreadSummary", get, "/conversations/unread-summary", "CHA-20: tab badges",
		func(ctx context.Context, userID string, _ *struct{}) (*UnreadSummaryOutput, error) {
			sum, err := h.Svc.UnreadSummary(ctx, userID)
			return &UnreadSummaryOutput{Body: sum}, err
		})
	op(h, api, "conversation", get, "/conversations/{conversationId}", "One open conversation; NOT_FOUND when closed, foreign or blocked (CHA-29)",
		func(ctx context.Context, userID string, in *ConversationPath) (*ChatConversationOutput, error) {
			c, err := h.Svc.Conversation(ctx, userID, in.ConversationID)
			if err != nil {
				return nil, err
			}
			out := &ChatConversationOutput{}
			out.Body.Conversation = c
			return out, nil
		})
	op(h, api, "messages", get, "/conversations/{conversationId}/messages", "CHA-23, CHA-15: messages newest first; before for history, after to catch up",
		func(ctx context.Context, userID string, in *MessagesInput) (*MessagesOutput, error) {
			page, err := h.Svc.Messages(ctx, userID, in.ConversationID, in.First, in.Before, in.After)
			return &MessagesOutput{Body: page}, err
		})
	op(h, api, "icebreakers", get, "/conversations/{conversationId}/icebreakers", "CHA-50..54: 3 suggested openers, none once the conversation has a message",
		func(ctx context.Context, userID string, in *IcebreakersInput) (*IcebreakersOutput, error) {
			list, err := h.Svc.Icebreakers(ctx, userID, in.ConversationID, in.Locale)
			if err != nil {
				return nil, err
			}
			out := &IcebreakersOutput{}
			out.Body.Icebreakers = list
			return out, nil
		})
	op(h, api, "matchConversation", get, "/matches/{id}/conversation", "MAT-21: the conversation, last message and unread count of a match",
		func(ctx context.Context, userID string, in *MatchConversationInput) (*MatchConversationOutput, error) {
			sum, err := h.Svc.MatchSummary(ctx, userID, in.MatchID)
			return &MatchConversationOutput{Body: sum}, err
		})
	op(h, api, "trendingGifs", get, "/gifs/trending", "CHA-72: the provider's trending GIFs, pg-13 or milder",
		func(ctx context.Context, _ string, in *TrendingGifsInput) (*GifsOutput, error) {
			page, err := h.Svc.TrendingGifs(ctx, in.First, in.After)
			return &GifsOutput{Body: page}, err
		})
	op(h, api, "searchGifs", get, "/gifs/search", "CHA-72: GIF search; an empty query is the trending list. Rate limited per member",
		func(ctx context.Context, userID string, in *SearchGifsInput) (*GifsOutput, error) {
			page, err := h.Svc.SearchGifs(ctx, userID, in.Query, in.First, in.After, in.Locale)
			return &GifsOutput{Body: page}, err
		})
	op(h, api, "createChatPhotoUpload", post, "/chat-uploads/photos", "CHA-7 step 1: presigned PUT for a private chat photo",
		func(ctx context.Context, userID string, in *CreateChatUploadInput) (*CreateChatUploadOutput, error) {
			return upload(h.Svc.CreatePhotoUpload(ctx, userID, in.Body.ContentType, in.Body.SizeBytes))
		})
	op(h, api, "createChatVoiceUpload", post, "/chat-uploads/voices", "CHA-82 step 1: presigned PUT for a private voice note",
		func(ctx context.Context, userID string, in *CreateChatUploadInput) (*CreateChatUploadOutput, error) {
			return upload(h.Svc.CreateVoiceUpload(ctx, userID, in.Body.ContentType, in.Body.SizeBytes))
		})
	op(h, api, "sendMessage", post, "/conversations/{conversationId}/messages",
		"CHA-5..9: text, photo, GIF or voice note; idempotent on clientMessageId; rate limited (CHA-30..32); CONFIRM_REQUIRED (CHA-60)",
		func(ctx context.Context, userID string, in *SendMessageInput) (*ChatMessageOutput, error) {
			b := in.Body
			return message(h.Svc.SendMessage(ctx, userID, biz.SendInput{
				ConversationID: in.ConversationID, ClientMessageID: b.ClientMessageID, Text: b.Text, PhotoUploadID: b.PhotoUploadID,
				GifID: b.GifID, VoiceUploadID: b.VoiceUploadID, VoiceDurationMs: b.VoiceDurationMs, VoiceWaveform: b.VoiceWaveform,
				Confirmed: b.Confirmed,
			}))
		})
	op(h, api, "unsendMessage", post, "/messages/{messageId}/unsend", "CHA-90..92: own message, within 15 minutes; UNSEND_EXPIRED after",
		func(ctx context.Context, userID string, in *UnsendMessageInput) (*ChatMessageOutput, error) {
			return message(h.Svc.UnsendMessage(ctx, userID, in.MessageID))
		})
	op(h, api, "markConversationRead", post, "/conversations/{conversationId}/read", "CHA-17: moves the read position forward only",
		func(ctx context.Context, userID string, in *MarkConversationReadInput) (*MarkConversationReadOutput, error) {
			r, err := h.Svc.MarkRead(ctx, userID, in.ConversationID, in.Body.MessageID)
			if err != nil {
				return nil, err
			}
			out := &MarkConversationReadOutput{}
			out.Body.Receipt = r
			return out, nil
		})
	op(h, api, "setTyping", post, "/conversations/{conversationId}/typing", "CHA-19: ephemeral, expires after 5 s without a refresh",
		func(ctx context.Context, userID string, in *SetTypingInput) (*ChatOkOutput, error) {
			if err := h.Svc.SetTyping(ctx, userID, in.ConversationID, in.Body.IsTyping); err != nil {
				return nil, err
			}
			return ok(), nil
		})
	op(h, api, "setConversationViewing", put, "/conversations/{conversationId}/viewing",
		"NTF-2: the conversation is open on a device (refresh every 30 s); notifications skip its pushes",
		func(ctx context.Context, userID string, in *SetConversationViewingInput) (*ChatOkOutput, error) {
			if err := h.Svc.SetViewing(ctx, userID, in.ConversationID, in.Body.Viewing); err != nil {
				return nil, err
			}
			return ok(), nil
		})
}

func (h *Handler) registerCalls(api huma.API) {
	get, post, put := nethttp.MethodGet, nethttp.MethodPost, nethttp.MethodPut

	op(h, api, "setVideoCalls", put, "/conversations/{conversationId}/video-calls", "CHA-100..102: my video call switch in one conversation",
		func(ctx context.Context, userID string, in *SetVideoCallsInput) (*SetVideoCallsOutput, error) {
			v, err := h.Svc.SetVideoCalls(ctx, userID, in.ConversationID, in.Body.Enabled)
			if err != nil {
				return nil, err
			}
			out := &SetVideoCallsOutput{}
			out.Body.VideoCalls = v
			return out, nil
		})
	op(h, api, "startCall", post, "/conversations/{conversationId}/calls", "CHA-109: rings the other member; returns the caller's join",
		func(ctx context.Context, userID string, in *ConversationPath) (*ChatCallOutput, error) {
			return call(h.Svc.StartCall(ctx, userID, in.ConversationID))
		})
	op(h, api, "activeCall", get, "/calls/active", "CHA-118: my ringing or ongoing call (app start, push tap, foreground)",
		func(ctx context.Context, userID string, _ *struct{}) (*ActiveChatCallOutput, error) {
			c, err := h.Svc.ActiveCall(ctx, userID)
			if err != nil {
				return nil, err
			}
			out := &ActiveChatCallOutput{}
			out.Body.Call = c
			return out, nil
		})
	op(h, api, "answerCall", post, "/calls/{callId}/answer", "CHA-111: the callee's join while ringing; unchanged otherwise",
		func(ctx context.Context, userID string, in *CallPath) (*ChatCallOutput, error) {
			return call(h.Svc.AnswerCall(ctx, userID, in.CallID))
		})
	op(h, api, "declineCall", post, "/calls/{callId}/decline", "CHA-111: decline a ringing call",
		func(ctx context.Context, userID string, in *CallPath) (*ChatCallOutput, error) {
			return call(h.Svc.DeclineCall(ctx, userID, in.CallID))
		})
	op(h, api, "endCall", post, "/calls/{callId}/end", "CHA-112: cancel, decline or hang up, depending on who and when",
		func(ctx context.Context, userID string, in *CallPath) (*ChatCallOutput, error) {
			return call(h.Svc.EndCall(ctx, userID, in.CallID))
		})
	op(h, api, "joinCall", post, "/calls/{callId}/join", "A fresh provider token, e.g. after the app restarted mid-call",
		func(ctx context.Context, userID string, in *CallPath) (*ChatCallOutput, error) {
			return call(h.Svc.JoinCall(ctx, userID, in.CallID))
		})
	op(h, api, "keepCallAlive", post, "/calls/{callId}/keep-alive", "CHA-113: every 20 s while ongoing; ok is false once the call is final",
		func(ctx context.Context, userID string, in *CallPath) (*ChatOkOutput, error) {
			alive, err := h.Svc.KeepCallAlive(ctx, userID, in.CallID)
			if err != nil {
				return nil, err
			}
			out := &ChatOkOutput{}
			out.Body.Ok = alive
			return out, nil
		})
}
