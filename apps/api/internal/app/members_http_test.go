package app

import (
	"fmt"
	"testing"

	"api/common/ids"
	"api/internal/testutil"
)

// ---- member helpers ----

type member struct {
	session
	Name string
}

// activeMember signs a member in and finishes their onboarding straight in the database (the
// onboarding endpoints are BP-2's tests): ACTIVE and two approved photos. gender is kept for the
// callers until BP-1.8 slims onboarding to the name.
func (h *harness) activeMember(t *testing.T, name, gender string) member {
	t.Helper()
	s := h.signIn(t, unique("dt")+"@example.test", "")
	uid := s.UserID
	mustExec(t, h, `UPDATE users SET status='ACTIVE', first_name=?, birthday='1995-05-05', birthday_confirmed_at=now(),
		gender=?, onboarding_completed_at=now(), last_active_at=now() WHERE id=?`, name, gender, uid)
	for pos := range 2 {
		mustExec(t, h, `INSERT INTO photos (id, user_id, file_id, storage_key, bucket, position, width, height, content_type, size_bytes, moderation_status, created_at, updated_at)
			VALUES (?, ?, ?, ?, 'test', ?, 800, 1000, 'image/jpeg', 1000, 'APPROVED', now(), now())`, ids.New(), uid, ids.New(), "photos/"+uid+"/"+fmt.Sprint(pos)+".jpg", pos)
	}
	return member{session: s, Name: name}
}

func mustExec(t *testing.T, h *harness, sql string, args ...any) {
	t.Helper()
	if err := h.rt.Deps.DB.WithContext(t.Context()).Exec(sql, args...).Error; err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
}

func testutilCode(t *testing.T, to string) string { return testutil.MailpitCode(t, to) }
