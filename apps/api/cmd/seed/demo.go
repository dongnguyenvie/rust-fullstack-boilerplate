//nolint:gosec // demo data is random on purpose, nothing here is a secret
package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"log/slog"
	"math/rand/v2"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"gorm.io/gorm"

	"api/common/ids"
	"api/component/uploadprovider"
	"api/internal/enum"
)

// Dev seed: demo members with a name and a small photo gallery, so lists and chats have something
// to show. Idempotent: every run first removes the members flagged is_demo (and their photos,
// files and objects), then creates them again.
//
// Env (optional):
//
//	SEED_DEMO_COUNT number of members, default 50
//
// Photos come from randomuser.me portraits and are uploaded to the S3_* bucket.

var names = []string{
	"Linh", "Mai", "Lan", "Hoa", "Trang", "Ngọc", "Thảo", "Hà", "Vy", "Chi",
	"Minh", "Huy", "Nam", "Khoa", "Long", "Đức", "Tuấn", "Hùng", "Bảo", "Phúc",
	"An", "Bình", "Dương", "Giang", "Hải", "Khánh", "Nguyên", "Phong", "Sương", "Vân",
}

func pick[T any](list []T) T { return list[rand.IntN(len(list))] }

func envInt(name string, def int) int {
	if v, err := strconv.Atoi(os.Getenv(name)); err == nil && v > 0 {
		return v
	}
	return def
}

// Portraits: randomuser.me has 100 per kind. Dealing from a shuffled deck means a portrait is
// reused only after all 100 were dealt.
type portraits struct {
	mu    sync.Mutex
	decks map[string][]int
	cache map[string][]byte
}

func (p *portraits) deal(kind string) int {
	p.mu.Lock()
	defer p.mu.Unlock()
	if len(p.decks[kind]) == 0 {
		p.decks[kind] = rand.Perm(100)
	}
	d := p.decks[kind]
	p.decks[kind] = d[:len(d)-1]
	return d[len(d)-1]
}

func (p *portraits) get(ctx context.Context, kind string, index int) ([]byte, error) {
	url := fmt.Sprintf("https://randomuser.me/api/portraits/%s/%d.jpg", kind, index)
	p.mu.Lock()
	b, ok := p.cache[url]
	p.mu.Unlock()
	if ok {
		return b, nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s -> %d", url, res.StatusCode)
	}
	if b, err = io.ReadAll(res.Body); err != nil {
		return nil, err
	}
	p.mu.Lock()
	p.cache[url] = b
	p.mu.Unlock()
	return b, nil
}

func upload(ctx context.Context, up uploadprovider.Provider, key string, body []byte) error {
	put, err := up.PresignPut(ctx, key, "image/jpeg", int64(len(body)), 5*time.Minute)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, put.Method, put.URL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	for k, v := range put.Headers {
		req.Header.Set(k, v)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode/100 != 2 {
		return fmt.Errorf("upload %s -> %d", key, res.StatusCode)
	}
	return nil
}

func removeDemoMembers(ctx context.Context, db *gorm.DB, up uploadprovider.Provider, log *slog.Logger) error {
	var userIDs []string
	if err := db.Raw(`SELECT id FROM users WHERE is_demo`).Scan(&userIDs).Error; err != nil || len(userIDs) == 0 {
		return err
	}
	var keys []string
	if err := db.Raw(`SELECT storage_key FROM files WHERE owner_user_id IN ?`, userIDs).Scan(&keys).Error; err != nil {
		return err
	}
	for _, k := range keys {
		if err := up.Delete(ctx, k); err != nil {
			log.Warn("object not deleted", "key", k, "err", err)
		}
	}
	err := db.Transaction(func(tx *gorm.DB) error {
		for _, stmt := range []string{
			`DELETE FROM photos WHERE user_id IN ?`,
			`DELETE FROM files WHERE owner_user_id IN ?`,
			`DELETE FROM users WHERE id IN ?`,
		} {
			if err := tx.Exec(stmt, userIDs).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err == nil {
		log.Info("removed previous demo members", "count", len(userIDs))
	}
	return err
}

func seedDemo(ctx context.Context, db *gorm.DB, up uploadprovider.Provider, log *slog.Logger) error {
	if up.Bucket() == "" {
		return fmt.Errorf("S3_BUCKET is not set")
	}
	if err := removeDemoMembers(ctx, db, up, log); err != nil {
		return err
	}
	count := envInt("SEED_DEMO_COUNT", 50)
	pics := &portraits{decks: map[string][]int{}, cache: map[string][]byte{}}
	kinds := []string{"women", "men"}
	now := time.Now().UTC()

	for n := 0; n < count; n++ {
		id := ids.New()
		locale := "en"
		if rand.Float64() < 0.6 {
			locale = "vi"
		}
		active := now.Add(-time.Duration(rand.IntN(24*14)) * time.Hour)
		kind := kinds[n%len(kinds)]

		err := db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Exec(`INSERT INTO users (id, email, is_demo, status, first_name, last_active_at, time_zone, locale, onboarding_completed_at, updated_at)
				VALUES (?, ?, true, 'ACTIVE', ?, ?, 'Asia/Ho_Chi_Minh', ?, ?, ?)`,
				id, fmt.Sprintf("demo-%d@demo.boilerplate.test", n+1), pick(names), active, locale, now, now).Error; err != nil {
				return err
			}
			for position, total := 0, rand.IntN(4); position < total; position++ {
				body, err := pics.get(ctx, kind, pics.deal(kind))
				if err != nil {
					return err
				}
				fileID := ids.New()
				key := fmt.Sprintf("files/%s/%s/%s.jpg", id, strings.ToLower(string(enum.FileFeatureTypeProfilePhoto)), fileID)
				if err := upload(ctx, up, key, body); err != nil {
					return err
				}
				if err := tx.Exec(`INSERT INTO files (id, owner_user_id, storage_key, bucket, original_name, content_type, size, feature_type, status, updated_at)
					VALUES (?, ?, ?, ?, 'photo.jpg', 'image/jpeg', ?, ?, ?, ?)`,
					fileID, id, key, up.Bucket(), len(body), string(enum.FileFeatureTypeProfilePhoto), string(enum.FileStatusAttached), now).Error; err != nil {
					return err
				}
				if err := tx.Exec(`INSERT INTO photos (id, user_id, file_id, storage_key, bucket, position, width, height, content_type, size_bytes, updated_at)
					VALUES (?, ?, ?, ?, ?, ?, 512, 512, 'image/jpeg', ?, ?)`,
					ids.New(), id, fileID, key, up.Bucket(), position, len(body), now).Error; err != nil {
					return err
				}
			}
			return nil
		})
		if err != nil {
			return fmt.Errorf("demo member %d: %w", n+1, err)
		}
		if (n+1)%20 == 0 {
			log.Info("demo members", "done", n+1, "of", count)
		}
	}
	log.Info("seeded demo members", "count", count)
	return nil
}
