package biz

import "testing"

func TestFindContactInfo(t *testing.T) {
	cases := []struct{ in, want string }{
		{"", ""},
		{"I love hiking and coffee", ""},
		{"I am 25 and 180 cm tall", ""},
		{"mail me at john@gmail.com", ruleEmail},
		{"john @ gmail . com", ruleEmail},
		{"john (at) gmail (dot) com", ruleEmail},
		{"visit https://example.com", ruleLink},
		{"www.mysite.vn", ruleLink},
		{"check out my.site.io", ruleLink},
		{"call me 0901 234 567", rulePhone},
		{"+84 (90) 123-4567", rulePhone},
		{"my number is 0 9 0 1 2 3 4 5 6 7", rulePhone},
		{"add me @cool_guy99", ruleSocialHandle},
		{"insta: cool.guy", ruleSocialHandle},
		{"snapchat cool.guy99", ruleSocialHandle},
		{"zalo: 0912345678", rulePhone},
		{"I live near the Line 1 metro", ""},
	}
	for _, c := range cases {
		if got := findContactInfo(c.in); got != c.want {
			t.Errorf("findContactInfo(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}

func TestCleanText(t *testing.T) {
	str := func(s string) *string { return &s }
	if cleanText(nil) != nil || cleanText(str("   \n  ")) != nil {
		t.Fatal("empty must be nil")
	}
	got := cleanText(str("  hello   world \n\n\n\n second  line  "))
	if got == nil || *got != "hello world\n\nsecond line" {
		t.Fatalf("%q", *got)
	}
	// NFC: decomposed é becomes one rune
	if got := cleanText(str("é")); *got != "é" {
		t.Fatalf("%q", *got)
	}
}
