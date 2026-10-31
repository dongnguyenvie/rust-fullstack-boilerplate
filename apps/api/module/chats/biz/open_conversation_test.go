package biz

import "testing"

// Placeholder for the test ticket (ENG-441); the cases are listed in BP-1.5's Notes.
func TestOpenConversation(t *testing.T) {
	t.Skip("test ticket: open on an allowed pair, return the existing one, refuse on the gate, block, self, inactive member")
}

func TestSendMessageGate(t *testing.T) {
	t.Skip("test ticket: NOT_FOUND when the gate closes after the conversation opened (P4.2)")
}
