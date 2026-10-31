package biz

import (
	"context"
	"encoding/json"

	"api/component/queue"
	"api/module/users/model"
)

// ExportFile is one file of the ZIP: JSON (marshalled indented) or raw Body.
type ExportFile struct {
	Name string
	JSON any
	Body []byte
}

// ExportRecord is one row of a module's export file. Row is marshalled as the owning module
// exports it; Key is the row's own id and Ref the member the row names (a match's other member, a
// swipe's target, a block's or report's member) or, for a message, the match it belongs to.
type ExportRecord struct {
	Row any
	Key string
	Ref string
}

// ProfileExport is the profile part of profile.json.
type ProfileExport struct {
	Profile           any
	Prompts           any
	ConnectedAccounts any
	DiscoverySettings any
}

// PhotosExport is the photos part of the export: photos.json, the video of profile.json and the
// original files.
type PhotosExport struct {
	Photos any
	Video  any
	Bodies []ExportFile
}

// SafetyExport is what the member blocked and reported.
type SafetyExport struct {
	Blocks  []ExportRecord
	Reports []ExportRecord
}

// Exports adds the member's files each module owns (profile.json, photos/, matches.json, ...,
// ACC-141). Other members appear by first name only (the rule is here, the data is the module's).
type Exports interface {
	Profile(ctx context.Context, userID string) (ProfileExport, error)
	Photos(ctx context.Context, userID string) (PhotosExport, error)
	// Matches are the member's matches; Ref is the other member.
	Matches(ctx context.Context, userID string) ([]ExportRecord, error)
	// Messages are the messages the member sent; Ref is the match id.
	Messages(ctx context.Context, userID string) ([]ExportRecord, error)
	// Swipes are the member's swipes; Ref is the target.
	Swipes(ctx context.Context, userID string) ([]ExportRecord, error)
	Safety(ctx context.Context, userID string) (SafetyExport, error)
	Subscriptions(ctx context.Context, userID string) (any, error)
}

// memberFiles assembles every file of a member's export.
type memberFiles struct {
	store BuildDataExportStore
	d     Deps
}

func (f memberFiles) all(ctx context.Context, userID string) ([]ExportFile, error) {
	files, err := f.own(ctx, userID)
	if err != nil {
		return nil, err
	}
	more, err := f.modules(ctx, userID)
	if err != nil {
		return nil, err
	}
	return append(files, more...), nil
}

// own is account.json and consents.json.
func (f memberFiles) own(ctx context.Context, userID string) ([]ExportFile, error) {
	m, err := f.store.FindUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	if m == nil {
		return nil, queue.Permanent(model.ErrNotFound)
	}
	identities, err := f.d.Identities.Identities(ctx, userID)
	if err != nil {
		return nil, err
	}
	consents, err := f.d.Identities.Consents(ctx, userID)
	if err != nil {
		return nil, err
	}
	methods := make([]map[string]any, len(identities))
	for i, id := range identities {
		methods[i] = map[string]any{"provider": id.Provider, "email": id.Email, "linkedAt": id.CreatedAt}
	}
	var location any
	if m.Lat != nil && m.Lng != nil {
		location = map[string]any{"lat": *m.Lat, "lng": *m.Lng, "updatedAt": m.LocationUpdatedAt}
	}
	account := map[string]any{
		"id": m.ID, "email": m.Email, "phone": m.Phone, "firstName": m.FirstName, "birthday": dateOnly(m.Birthday),
		"gender": m.Gender, "interestedIn": []string(m.InterestedIn), "locale": m.Locale, "timeZone": m.TimeZone,
		"status": m.Status, "location": location, "createdAt": m.CreatedAt,
		"onboardingCompletedAt": m.OnboardingCompletedAt, "signInMethods": methods,
	}
	accepted := make([]map[string]any, len(consents))
	for i, c := range consents {
		accepted[i] = map[string]any{
			"document": c.Document, "version": c.Version, "acceptedAt": c.AcceptedAt, "platform": c.Platform, "appVersion": c.AppVersion,
		}
	}
	return []ExportFile{{Name: "account.json", JSON: account}, {Name: "consents.json", JSON: accepted}}, nil
}

// modules is the files of the other modules, each other member named by first name.
func (f memberFiles) modules(ctx context.Context, userID string) ([]ExportFile, error) {
	x := f.d.Exports
	prof, err := x.Profile(ctx, userID)
	if err != nil {
		return nil, err
	}
	pics, err := x.Photos(ctx, userID)
	if err != nil {
		return nil, err
	}
	matches, err := x.Matches(ctx, userID)
	if err != nil {
		return nil, err
	}
	messages, err := x.Messages(ctx, userID)
	if err != nil {
		return nil, err
	}
	swipes, err := x.Swipes(ctx, userID)
	if err != nil {
		return nil, err
	}
	made, err := x.Safety(ctx, userID)
	if err != nil {
		return nil, err
	}
	subs, err := x.Subscriptions(ctx, userID)
	if err != nil {
		return nil, err
	}

	var others []string
	otherOf := make(map[string]string, len(matches))
	for _, m := range matches {
		others = append(others, m.Ref)
		otherOf[m.Key] = m.Ref
	}
	for _, group := range [][]ExportRecord{swipes, made.Blocks, made.Reports} {
		for _, r := range group {
			others = append(others, r.Ref)
		}
	}
	names, err := f.firstNames(ctx, others)
	if err != nil {
		return nil, err
	}

	files := []ExportFile{
		{Name: "profile.json", JSON: map[string]any{
			"profile": prof.Profile, "prompts": prof.Prompts, "video": pics.Video,
			"connectedAccounts": prof.ConnectedAccounts, "discoverySettings": prof.DiscoverySettings,
		}},
		{Name: "photos/photos.json", JSON: pics.Photos},
	}
	files = append(files, pics.Bodies...)
	named := []struct {
		file, field string
		rows        []ExportRecord
		nameOf      func(ExportRecord) string
	}{
		{"matches.json", "withFirstName", matches, func(r ExportRecord) string { return r.Ref }},
		{"messages.json", "toFirstName", messages, func(r ExportRecord) string { return otherOf[r.Ref] }},
		{"swipes.json", "onFirstName", swipes, func(r ExportRecord) string { return r.Ref }},
	}
	for _, n := range named {
		out, err := withNames(n.rows, n.field, names, n.nameOf)
		if err != nil {
			return nil, err
		}
		files = append(files, ExportFile{Name: n.file, JSON: out})
	}
	blocks, err := withNames(made.Blocks, "firstName", names, func(r ExportRecord) string { return r.Ref })
	if err != nil {
		return nil, err
	}
	reports, err := withNames(made.Reports, "aboutFirstName", names, func(r ExportRecord) string { return r.Ref })
	if err != nil {
		return nil, err
	}
	files = append(files,
		ExportFile{Name: "blocks_reports_made.json", JSON: map[string]any{"blocks": blocks, "reports": reports}},
		ExportFile{Name: "subscriptions.json", JSON: subs})
	return files, nil
}

// withNames is each row as an object with the first name of its member next to it.
func withNames(rows []ExportRecord, field string, names map[string]*string, nameOf func(ExportRecord) string) ([]map[string]any, error) {
	out := make([]map[string]any, len(rows))
	for i, r := range rows {
		raw, err := json.Marshal(r.Row)
		if err != nil {
			return nil, err
		}
		obj := map[string]any{}
		if err := json.Unmarshal(raw, &obj); err != nil {
			return nil, err
		}
		obj[field] = names[nameOf(r)]
		out[i] = obj
	}
	return out, nil
}

// firstNames are the first names of the members among ids that still exist (nil when unset).
func (f memberFiles) firstNames(ctx context.Context, ids []string) (map[string]*string, error) {
	out := map[string]*string{}
	if len(ids) == 0 {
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
	rows, err := f.store.FindUsers(ctx, uniq)
	for _, m := range rows {
		out[m.ID] = m.FirstName
	}
	return out, err
}
