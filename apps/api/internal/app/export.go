package app

import (
	"context"

	chatsbiz "api/module/chats/biz"
	matchesbiz "api/module/matches/biz"
	photosbiz "api/module/photos/biz"
	profilesbiz "api/module/profiles/biz"
	safetybiz "api/module/safety/biz"
	subscriptionsbiz "api/module/subscriptions/biz"
	swipesbiz "api/module/swipes/biz"
	usersbiz "api/module/users/biz"
)

// memberExport is the users ExportSource over the other modules (ACC-141): profile.json, photos/,
// matches.json, messages.json, swipes.json, blocks_reports_made.json and subscriptions.json. Other
// members appear by first name only. modules fills the providers as each module is built; one left
// unset adds nothing.
type memberExport struct {
	w        *wiring
	profiles interface {
		Export(ctx context.Context, userID string) (profilesbiz.Export, error)
	}
	photos interface {
		Export(ctx context.Context, userID string) (photosbiz.Export, error)
	}
	matches interface {
		Export(ctx context.Context, userID string) ([]matchesbiz.ExportMatch, error)
	}
	chats interface {
		Export(ctx context.Context, userID string) ([]chatsbiz.ExportMessage, error)
	}
	swipes interface {
		Export(ctx context.Context, userID string) ([]swipesbiz.ExportSwipe, error)
	}
	safety interface {
		Export(ctx context.Context, userID string) (safetybiz.Export, error)
	}
	subscriptions interface {
		Export(ctx context.Context, userID string) (subscriptionsbiz.Export, error)
	}
}

var _ usersbiz.ExportSource = (*memberExport)(nil)

type exportedMatch struct {
	matchesbiz.ExportMatch
	WithFirstName *string `json:"withFirstName"`
}

type exportedMessage struct {
	chatsbiz.ExportMessage
	ToFirstName *string `json:"toFirstName"`
}

type exportedSwipe struct {
	swipesbiz.ExportSwipe
	OnFirstName *string `json:"onFirstName"`
}

type exportedBlock struct {
	FirstName *string `json:"firstName"`
	safetybiz.ExportBlock
}

type exportedReport struct {
	AboutFirstName *string `json:"aboutFirstName"`
	safetybiz.ExportReport
}

// ExportFiles implements usersbiz.ExportSource.
func (e *memberExport) ExportFiles(ctx context.Context, userID string) ([]usersbiz.ExportFile, error) {
	var (
		files    []usersbiz.ExportFile
		prof     profilesbiz.Export
		pics     photosbiz.Export
		matches  []matchesbiz.ExportMatch
		messages []chatsbiz.ExportMessage
		swipes   []swipesbiz.ExportSwipe
		made     safetybiz.Export
		err      error
	)
	if e.profiles != nil {
		if prof, err = e.profiles.Export(ctx, userID); err != nil {
			return nil, err
		}
	}
	if e.photos != nil {
		if pics, err = e.photos.Export(ctx, userID); err != nil {
			return nil, err
		}
	}
	if e.profiles != nil || e.photos != nil {
		files = append(files, usersbiz.ExportFile{Name: "profile.json", JSON: map[string]any{
			"profile": prof.Profile, "prompts": nonNil(prof.Prompts), "video": pics.Video,
			"connectedAccounts": nonNil(prof.ConnectedAccounts), "discoverySettings": prof.DiscoverySettings,
		}})
	}
	if e.photos != nil {
		files = append(files, usersbiz.ExportFile{Name: "photos/photos.json", JSON: nonNil(pics.Photos)})
		for _, b := range pics.Bodies {
			files = append(files, usersbiz.ExportFile{Name: b.Name, Body: b.Body})
		}
	}
	if e.matches != nil {
		if matches, err = e.matches.Export(ctx, userID); err != nil {
			return nil, err
		}
	}
	if e.chats != nil {
		if messages, err = e.chats.Export(ctx, userID); err != nil {
			return nil, err
		}
	}
	if e.swipes != nil {
		if swipes, err = e.swipes.Export(ctx, userID); err != nil {
			return nil, err
		}
	}
	if e.safety != nil {
		if made, err = e.safety.Export(ctx, userID); err != nil {
			return nil, err
		}
	}

	var others []string
	otherOf := make(map[string]string, len(matches))
	for _, m := range matches {
		others = append(others, m.OtherID)
		otherOf[m.ID] = m.OtherID
	}
	for _, s := range swipes {
		others = append(others, s.TargetID)
	}
	for _, b := range made.Blocks {
		others = append(others, b.BlockedID)
	}
	for _, r := range made.Reports {
		others = append(others, r.ReportedID)
	}
	names, err := e.firstNames(ctx, others)
	if err != nil {
		return nil, err
	}

	if e.matches != nil {
		out := make([]exportedMatch, len(matches))
		for i, m := range matches {
			out[i] = exportedMatch{ExportMatch: m, WithFirstName: names[m.OtherID]}
		}
		files = append(files, usersbiz.ExportFile{Name: "matches.json", JSON: out})
	}
	if e.chats != nil {
		out := make([]exportedMessage, len(messages))
		for i, m := range messages {
			out[i] = exportedMessage{ExportMessage: m}
			if other, ok := otherOf[m.MatchID]; ok {
				out[i].ToFirstName = names[other]
			}
		}
		files = append(files, usersbiz.ExportFile{Name: "messages.json", JSON: out})
	}
	if e.swipes != nil {
		out := make([]exportedSwipe, len(swipes))
		for i, s := range swipes {
			out[i] = exportedSwipe{ExportSwipe: s, OnFirstName: names[s.TargetID]}
		}
		files = append(files, usersbiz.ExportFile{Name: "swipes.json", JSON: out})
	}
	if e.safety != nil {
		blocks := make([]exportedBlock, len(made.Blocks))
		for i, b := range made.Blocks {
			blocks[i] = exportedBlock{FirstName: names[b.BlockedID], ExportBlock: b}
		}
		reports := make([]exportedReport, len(made.Reports))
		for i, r := range made.Reports {
			reports[i] = exportedReport{AboutFirstName: names[r.ReportedID], ExportReport: r}
		}
		files = append(files, usersbiz.ExportFile{Name: "blocks_reports_made.json", JSON: map[string]any{"blocks": blocks, "reports": reports}})
	}
	if e.subscriptions != nil {
		subs, err := e.subscriptions.Export(ctx, userID)
		if err != nil {
			return nil, err
		}
		files = append(files, usersbiz.ExportFile{Name: "subscriptions.json", JSON: subs})
	}
	return files, nil
}

// firstNames are the first names of the members among ids that still exist (nil when unset).
func (e *memberExport) firstNames(ctx context.Context, ids []string) (map[string]*string, error) {
	out := map[string]*string{}
	if len(ids) == 0 || e.w == nil || e.w.users == nil {
		return out, nil
	}
	seen := make(map[string]bool, len(ids))
	uniq := make([]string, 0, len(ids))
	for _, id := range ids {
		if !seen[id] {
			seen[id] = true
			uniq = append(uniq, id)
		}
	}
	rows, err := e.w.users.AccountsByID(ctx, uniq)
	for _, a := range rows {
		out[a.ID] = a.FirstName
	}
	return out, err
}

func nonNil[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}
