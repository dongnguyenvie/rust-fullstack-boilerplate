package biz

import "context"

// OnBanListSection is the "banList" block of a member's detail page.
type OnBanListSection struct {
	OnBanList bool `json:"onBanList" doc:"The member's email, phone or sign-in subject is on the ban list"`
}

// OnBanList reports whether any identity of the member is on the ban list (MOD-20).
func (s *Service) OnBanList(ctx context.Context, userID string) (OnBanListSection, error) {
	values, err := s.Accounts.IdentityValues(ctx, userID)
	if err != nil {
		return OnBanListSection{}, err
	}
	hashes := make([]string, 0, len(values))
	for _, v := range values {
		val := v.Value
		if v.Kind == "email" {
			val = canonicalEmail(val)
		}
		hashes = append(hashes, s.hash(val))
	}
	if len(hashes) == 0 {
		return OnBanListSection{}, nil
	}
	e, err := s.Store.FindBanEntry(ctx, hashes)
	return OnBanListSection{OnBanList: e != nil}, err
}
