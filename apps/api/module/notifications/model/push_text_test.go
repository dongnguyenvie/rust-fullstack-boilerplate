package model_test

import (
	"testing"

	"api/internal/enum"
	"api/module/notifications/model"
)

func TestPushTextFor(t *testing.T) {
	nm := enum.NotificationTypeNewMessage
	cases := []struct {
		name   string
		locale string
		in     model.PushTextInput
		want   model.PushText
	}{
		{"text", "en", model.PushTextInput{Name: "Bob", Text: " hi "}, model.PushText{Title: "Bob", Body: "hi"}},
		{"photo has no text", "en", model.PushTextInput{Name: "Bob"}, model.PushText{Title: "Bob", Body: "📷 Photo"}},
		{"photo, vi", "vi", model.PushTextInput{Name: "Bob"}, model.PushText{Title: "Bob", Body: "📷 Ảnh"}},
		{"no name", "en", model.PushTextInput{Text: "hi"}, model.PushText{Title: "Someone", Body: "hi"}},
		{"no name, vi", "vi", model.PushTextInput{Text: "hi"}, model.PushText{Title: "Ai đó", Body: "hi"}},
		{"collapsed", "en", model.PushTextInput{Name: "Bob", Text: "hi", Count: 3}, model.PushText{Title: "Bob", Body: "Sent 3 messages"}},
		{"collapsed, vi", "vi", model.PushTextInput{Name: "Bob", Count: 2}, model.PushText{Title: "Bob", Body: "Đã gửi 2 tin nhắn"}},
		{"count 1 is not collapsed", "en", model.PushTextInput{Name: "Bob", Text: "hi", Count: 1}, model.PushText{Title: "Bob", Body: "hi"}},
		{"unknown locale falls back to en", "fr", model.PushTextInput{Name: "Bob"}, model.PushText{Title: "Bob", Body: "📷 Photo"}},
	}
	for _, c := range cases {
		if got := model.PushTextFor(nm, c.locale, c.in); got != c.want {
			t.Errorf("%s: got %+v, want %+v", c.name, got, c.want)
		}
	}
	if got := model.PushTextFor("gone_type", "en", model.PushTextInput{Name: "Bob"}); got != (model.PushText{}) {
		t.Errorf("a removed type got text %+v", got)
	}
}

func TestPreferencesEnabled(t *testing.T) {
	d := model.DefaultPreferences("u")
	if !d.Enabled(enum.NotificationTypeNewMessage) {
		t.Fatal("new_message is on by default")
	}
	off := model.Preferences{UserID: "u", NewMessage: false}
	if off.Enabled(enum.NotificationTypeNewMessage) {
		t.Fatal("new_message is off when the toggle is off")
	}
	if !off.Enabled("unmapped") {
		t.Fatal("a type without a toggle stays enabled")
	}
}
