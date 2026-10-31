package biz

import "context"

// ChatsProfile is what the chats icebreakers read of a profile (CHA-51..53).
type ChatsProfile struct {
	Interests []string
	JobTitle  *string
	School    *string
}

// ChatsProfiles are the icebreaker details of the members among userIDs (one query); a member
// without a profile is missing.
func (s *Service) ChatsProfiles(ctx context.Context, userIDs []string) (map[string]ChatsProfile, error) {
	out := map[string]ChatsProfile{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := s.Store.Profiles(ctx, userIDs)
	for _, p := range rows {
		out[p.UserID] = ChatsProfile{Interests: []string(p.Interests), JobTitle: p.JobTitle, School: p.School}
	}
	return out, err
}
