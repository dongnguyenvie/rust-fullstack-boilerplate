package biz_test

import (
	"context"
	"io"
	"log/slog"
	"slices"
	"strings"
	"testing"
	"time"

	"api/common/apperror"
	"api/common/clock"
	"api/common/ids"
	"api/common/paging"
	"api/component/observability"
	"api/internal/enum"
	"api/module/users/biz"
	"api/module/users/model"
)

// onboardingStore keeps users by id; the update and completion writes are the real column rules.
type onboardingStore struct {
	biz.Store
	users map[string]*model.User
}

func (s *onboardingStore) FindUser(_ context.Context, id string) (*model.User, error) {
	if u := s.users[id]; u != nil {
		c := *u
		return &c, nil
	}
	return nil, nil
}

func (s *onboardingStore) InTx(ctx context.Context, fn func(context.Context) error) error {
	return fn(ctx)
}

func (s *onboardingStore) UpdateUser(_ context.Context, id string, fields map[string]any) error {
	if name, ok := fields["first_name"].(string); ok {
		s.users[id].FirstName = &name
	}
	return nil
}

func (s *onboardingStore) CompleteOnboarding(_ context.Context, id string, now time.Time) (bool, error) {
	u := s.users[id]
	if u.Status != string(enum.MemberStatusOnboarding) || u.OnboardingCompletedAt != nil {
		return false, nil
	}
	u.Status, u.OnboardingCompletedAt = string(enum.MemberStatusActive), &now
	return true, nil
}

func (s *onboardingStore) ListDirectory(_ context.Context, q biz.DirectoryQuery) ([]model.User, error) {
	var out []model.User
	for _, u := range s.users {
		if u.Status != string(enum.MemberStatusActive) || u.ID == q.ViewerID || slices.Contains(q.Exclude, u.ID) {
			continue
		}
		if q.Query != "" && (u.FirstName == nil || !strings.Contains(strings.ToLower(*u.FirstName), strings.ToLower(q.Query))) {
			continue
		}
		if q.After != nil && !(u.CreatedAt.Before(q.After.At) || (u.CreatedAt.Equal(q.After.At) && u.ID < q.After.ID)) {
			continue
		}
		out = append(out, *u)
	}
	slices.SortFunc(out, func(a, b model.User) int {
		if c := b.CreatedAt.Compare(a.CreatedAt); c != 0 {
			return c
		}
		return strings.Compare(b.ID, a.ID)
	})
	if len(out) > q.Limit {
		out = out[:q.Limit]
	}
	return out, nil
}

type accountsConsent struct {
	biz.Accounts
	has bool
}

func (a accountsConsent) HasCurrentConsent(context.Context, string) (bool, error) { return a.has, nil }

type blockedIDs []string

func (b blockedIDs) BlockedIDs(context.Context, string) ([]string, error) { return b, nil }

type firstPhotos map[string]string

func (p firstPhotos) FirstPhotoURLs(_ context.Context, memberIDs []string) (map[string]string, error) {
	out := map[string]string{}
	for _, id := range memberIDs {
		if u, ok := p[id]; ok {
			out[id] = u
		}
	}
	return out, nil
}

func onboardingDeps(has bool, blocked []string, photos map[string]string) biz.Deps {
	return biz.Deps{
		Log: slog.New(slog.NewTextHandler(io.Discard, nil)), Clock: clock.NewFixed(time.Date(2026, 11, 1, 9, 0, 0, 0, time.UTC)),
		Events: &publishedTopics{}, Analytics: observability.NoopAnalytics{},
		Accounts: accountsConsent{has: has}, Blocks: blockedIDs(blocked), Photos: firstPhotos(photos),
	}
}

type publishedTopics struct{ topics []string }

func (p *publishedTopics) Publish(_ context.Context, topic string, _ any) error {
	p.topics = append(p.topics, topic)
	return nil
}

func newMember(status enum.MemberStatus, name string, createdAt time.Time) *model.User {
	id := ids.New()
	u := &model.User{ID: id, Email: id + "@b.co", Status: string(status), CreatedAt: createdAt}
	if name != "" {
		u.FirstName = &name
	}
	return u
}

func TestUpdateOnboardingName(t *testing.T) {
	ctx := context.Background()
	u := newMember(enum.MemberStatusOnboarding, "", time.Now())
	st := &onboardingStore{users: map[string]*model.User{u.ID: u}}
	uc := biz.NewUpdateOnboarding(st, onboardingDeps(true, nil, nil))

	for _, bad := range []string{"", "   ", "Anna1", "@anna", strings.Repeat("a", model.FirstNameMax+1), "Anna<b>"} {
		_, err := uc.Run(ctx, u.ID, biz.OnboardingInput{FirstName: &bad})
		if errCode(t, err) != apperror.CodeInvalidFirstName {
			t.Fatalf("name %q: err = %v, want INVALID_FIRST_NAME", bad, err)
		}
	}
	if u.FirstName != nil {
		t.Fatalf("an invalid name was saved: %q", *u.FirstName)
	}

	name := "  Anna   Maria "
	me, err := uc.Run(ctx, u.ID, biz.OnboardingInput{FirstName: &name})
	if err != nil {
		t.Fatal(err)
	}
	if me.FirstName == nil || *me.FirstName != "Anna Maria" || me.Onboarding.NextStep != enum.OnboardingStepDone {
		t.Fatalf("me = %+v, want the trimmed name and nextStep DONE", me)
	}
}

func TestOnboardingNextStep(t *testing.T) {
	ctx := context.Background()
	noName := newMember(enum.MemberStatusOnboarding, "", time.Now())
	named := newMember(enum.MemberStatusOnboarding, "Anna", time.Now())
	st := &onboardingStore{users: map[string]*model.User{noName.ID: noName, named.ID: named}}
	my := biz.NewMyAccount(st, onboardingDeps(true, nil, nil))
	me, err := my.Run(ctx, noName.ID)
	if err != nil || me.Onboarding.NextStep != enum.OnboardingStepName {
		t.Fatalf("no name: %+v, %v; want NAME", me.Onboarding, err)
	}
	me, err = my.Run(ctx, named.ID)
	if err != nil || me.Onboarding.NextStep != enum.OnboardingStepDone {
		t.Fatalf("named: %+v, %v; want DONE", me.Onboarding, err)
	}
}

func TestCompleteOnboarding(t *testing.T) {
	ctx := context.Background()

	t.Run("name and consent make the member ACTIVE", func(t *testing.T) {
		u := newMember(enum.MemberStatusOnboarding, "Anna", time.Now())
		st := &onboardingStore{users: map[string]*model.User{u.ID: u}}
		d := onboardingDeps(true, nil, nil)
		me, err := biz.NewCompleteOnboarding(st, d).Run(ctx, u.ID)
		if err != nil {
			t.Fatal(err)
		}
		if me.Status != enum.MemberStatusActive || !me.Onboarding.Completed {
			t.Fatalf("me = %+v, want ACTIVE and completed", me)
		}
		if topics := d.Events.(*publishedTopics).topics; len(topics) != 1 || topics[0] != model.TopicOnboarded {
			t.Fatalf("events = %v, want one %s", topics, model.TopicOnboarded)
		}
		// a second call changes nothing and publishes nothing
		if _, err := biz.NewCompleteOnboarding(st, d).Run(ctx, u.ID); err != nil {
			t.Fatal(err)
		}
		if topics := d.Events.(*publishedTopics).topics; len(topics) != 1 {
			t.Fatalf("events = %v after a repeat, want one", topics)
		}
	})

	t.Run("without a name it is ONBOARDING_INCOMPLETE with nextStep NAME", func(t *testing.T) {
		u := newMember(enum.MemberStatusOnboarding, "", time.Now())
		st := &onboardingStore{users: map[string]*model.User{u.ID: u}}
		_, err := biz.NewCompleteOnboarding(st, onboardingDeps(true, nil, nil)).Run(ctx, u.ID)
		if errCode(t, err) != apperror.CodeOnboardingIncomplete {
			t.Fatalf("err = %v", err)
		}
		if u.Status != string(enum.MemberStatusOnboarding) {
			t.Fatalf("status = %s, want ONBOARDING", u.Status)
		}
	})

	t.Run("without the current consent it is ONBOARDING_INCOMPLETE", func(t *testing.T) {
		u := newMember(enum.MemberStatusOnboarding, "Anna", time.Now())
		st := &onboardingStore{users: map[string]*model.User{u.ID: u}}
		_, err := biz.NewCompleteOnboarding(st, onboardingDeps(false, nil, nil)).Run(ctx, u.ID)
		if errCode(t, err) != apperror.CodeOnboardingIncomplete {
			t.Fatalf("err = %v", err)
		}
		if u.OnboardingCompletedAt != nil {
			t.Fatal("onboarding was completed without consent")
		}
	})
}

func TestMemberDirectory(t *testing.T) {
	ctx := context.Background()
	base := time.Date(2026, 11, 1, 8, 0, 0, 0, time.UTC)
	viewer := newMember(enum.MemberStatusActive, "Viewer", base)
	oldest := newMember(enum.MemberStatusActive, "Ann", base.Add(1*time.Minute))
	blocked := newMember(enum.MemberStatusActive, "Anya", base.Add(2*time.Minute))
	suspended := newMember(enum.MemberStatusSuspended, "Anke", base.Add(3*time.Minute))
	onboarding := newMember(enum.MemberStatusOnboarding, "Ana", base.Add(4*time.Minute))
	middle := newMember(enum.MemberStatusActive, "Bea", base.Add(5*time.Minute))
	newest := newMember(enum.MemberStatusActive, "Cleo", base.Add(6*time.Minute))
	st := &onboardingStore{users: map[string]*model.User{}}
	for _, u := range []*model.User{viewer, oldest, blocked, suspended, onboarding, middle, newest} {
		st.users[u.ID] = u
	}
	d := onboardingDeps(true, []string{blocked.ID}, map[string]string{newest.ID: "https://img/cleo.jpg"})
	uc := biz.NewMemberDirectory(st, d)

	t.Run("lists active members except self and blocked, newest first, with the first photo", func(t *testing.T) {
		page, err := uc.Run(ctx, biz.MemberDirectoryInput{ViewerID: viewer.ID})
		if err != nil {
			t.Fatal(err)
		}
		var got []string
		for _, r := range page.Data {
			got = append(got, r.Name)
		}
		if want := []string{"Cleo", "Bea", "Ann"}; !slices.Equal(got, want) {
			t.Fatalf("names = %v, want %v", got, want)
		}
		if page.Data[0].PhotoURL == nil || *page.Data[0].PhotoURL != "https://img/cleo.jpg" || page.Data[1].PhotoURL != nil {
			t.Fatalf("photos = %+v", page.Data)
		}
		if page.PageInfo.HasNextPage {
			t.Fatal("hasNextPage on a single page")
		}
	})

	t.Run("pages on first and after", func(t *testing.T) {
		first, err := uc.Run(ctx, biz.MemberDirectoryInput{ViewerID: viewer.ID, Page: paging.Input{First: 2}})
		if err != nil {
			t.Fatal(err)
		}
		if len(first.Data) != 2 || !first.PageInfo.HasNextPage || first.PageInfo.EndCursor == nil {
			t.Fatalf("first page = %+v", first)
		}
		second, err := uc.Run(ctx, biz.MemberDirectoryInput{ViewerID: viewer.ID, Page: paging.Input{First: 2, After: *first.PageInfo.EndCursor}})
		if err != nil {
			t.Fatal(err)
		}
		if len(second.Data) != 1 || second.Data[0].Name != "Ann" || second.PageInfo.HasNextPage {
			t.Fatalf("second page = %+v", second)
		}
	})

	t.Run("filters by name and rejects a malformed cursor", func(t *testing.T) {
		page, err := uc.Run(ctx, biz.MemberDirectoryInput{ViewerID: viewer.ID, Query: " be "})
		if err != nil || len(page.Data) != 1 || page.Data[0].Name != "Bea" {
			t.Fatalf("query page = %+v, %v", page, err)
		}
		_, err = uc.Run(ctx, biz.MemberDirectoryInput{ViewerID: viewer.ID, Page: paging.Input{After: "not-a-cursor"}})
		if err == nil {
			t.Fatal("a malformed cursor was accepted")
		}
	})
}

func TestMemberCard(t *testing.T) {
	ctx := context.Background()
	active := newMember(enum.MemberStatusActive, "Ann", time.Now())
	blocked := newMember(enum.MemberStatusActive, "Anya", time.Now())
	suspended := newMember(enum.MemberStatusSuspended, "Anke", time.Now())
	st := &onboardingStore{users: map[string]*model.User{active.ID: active, blocked.ID: blocked, suspended.ID: suspended}}
	uc := biz.NewMemberCard(st, onboardingDeps(true, []string{blocked.ID}, nil))

	row, err := uc.Run(ctx, ids.New(), active.ID)
	if err != nil || row.Name != "Ann" {
		t.Fatalf("active: %+v, %v", row, err)
	}
	for name, id := range map[string]string{"blocked": blocked.ID, "suspended": suspended.ID, "unknown": ids.New()} {
		if _, err := uc.Run(ctx, ids.New(), id); errCode(t, err) != apperror.CodeNotFound {
			t.Fatalf("%s: err = %v, want NOT_FOUND", name, err)
		}
	}
}
