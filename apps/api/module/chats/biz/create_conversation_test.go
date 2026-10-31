package biz

import "testing"

// Placeholders for the test ticket (ENG-441); the cases are listed in BP-1.5's Notes.
func TestCreateConversation(t *testing.T) {
	t.Skip("test ticket: opens for an allowed pair and publishes chats.conversationOpened; returns the existing one without an event; INVALID_TARGET for oneself; NOT_FOUND for an unknown or inactive member; CHAT_NOT_ALLOWED when the gate refuses, also for an existing pair (CHA-125); RATE_LIMITED after 30 calls an hour (CHA-126); concurrent calls return one conversation")
}

func TestSendMessageNoGate(t *testing.T) {
	t.Skip("test ticket: sending in an open conversation does not ask the gate (CHA-125)")
}
