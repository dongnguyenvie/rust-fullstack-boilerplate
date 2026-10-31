//nolint:gosec // demo data is random on purpose, nothing here is a secret
package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"log/slog"
	"math"
	"math/rand/v2"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/lib/pq"
	"gorm.io/gorm"

	"api/common/ids"
	"api/component/uploadprovider"
	"api/internal/enum"
)

// Dev seed: demo members around configurable centres so the discovery deck has something to
// show. Idempotent: every run first removes the members flagged is_demo (and their photos, files
// and objects), then creates them again.
//
// Env (all optional):
//
//	SEED_DEMO_COUNT     number of members, default 200
//	SEED_DEMO_CENTRES   "lat,lng;lat,lng", default Ho Chi Minh City and Hanoi
//	SEED_DEMO_RADIUS_KM spread around each centre, default 15
//	SEED_DEV_EMAIL      some demo members like this account (once a swipes table exists)
//
// Photos come from randomuser.me portraits and are uploaded to the S3_* bucket.

var (
	women   = []string{"Linh", "Mai", "Lan", "Hoa", "Trang", "Ngọc", "Thảo", "Hà", "Vy", "Chi", "Anh", "Yến", "Nhi", "Phương", "My", "Thu", "Quỳnh", "Hạnh", "Ly", "Trâm"}
	men     = []string{"Minh", "Huy", "Nam", "Khoa", "Long", "Đức", "Tuấn", "Hùng", "Bảo", "Phúc", "Quân", "Sơn", "Thành", "Việt", "Dũng", "Khang", "Tâm", "Hiếu", "Kiên", "Lâm"}
	neutral = []string{"An", "Bình", "Dương", "Giang", "Hải", "Khánh", "Nguyên", "Phong", "Sương", "Vân"}

	bios = [][2]string{
		{"Coffee first, plans second.", "Cà phê trước, kế hoạch sau."},
		{"Weekend hikes and street food.", "Cuối tuần đi trekking và ăn vặt."},
		{"Dog person. Will trade playlists.", "Mê chó. Sẵn sàng đổi playlist."},
		{"Looking for someone to explore new cafes with.", "Tìm người cùng khám phá quán cà phê mới."},
		{"Engineer by day, amateur cook by night.", "Ban ngày làm kỹ sư, ban đêm làm đầu bếp nghiệp dư."},
		{"Beach trips beat city breaks.", "Đi biển vui hơn đi phố."},
		{"Bookworm with a gym habit.", "Mọt sách nhưng vẫn đi tập gym."},
		{"Always up for karaoke.", "Lúc nào cũng sẵn sàng đi karaoke."},
		{"Photographer chasing golden hour.", "Chụp ảnh đuổi theo hoàng hôn."},
		{"New in town, show me your favourite spot.", "Mới đến thành phố, chỉ mình chỗ bạn thích nhé."},
	}
	jobs      = []string{"Designer", "Software engineer", "Nurse", "Teacher", "Marketing manager", "Barista", "Accountant", "Photographer", "Architect", "Product manager"}
	companies = []string{"Saigon Studio", "Lotus Labs", "Pho Digital", "Banyan Co", "Mekong Works"}
	schools   = []string{"Hanoi University", "HCMC University of Technology", "RMIT Vietnam", "FPT University", "Foreign Trade University"}

	// interests is the fixed catalog of packages/core constants/profile.constant.ts.
	interests = []string{
		"travel", "hiking", "camping", "beach", "gym", "running", "yoga", "football", "badminton", "swimming",
		"cycling", "cooking", "coffee", "food", "wine", "music", "concerts", "karaoke", "movies", "anime",
		"reading", "writing", "photography", "art", "fashion", "gaming", "tech", "pets", "volunteering", "startups",
	}
)

func pick[T any](list []T) T { return list[rand.IntN(len(list))] }

func sample[T any](list []T, n int) []T {
	out := append([]T(nil), list...)
	rand.Shuffle(len(out), func(i, j int) { out[i], out[j] = out[j], out[i] })
	return out[:min(n, len(out))]
}

func envInt(name string, def int) int {
	if v, err := strconv.Atoi(os.Getenv(name)); err == nil {
		return v
	}
	return def
}

type centre struct{ lat, lng float64 }

func centres() ([]centre, error) {
	raw := os.Getenv("SEED_DEMO_CENTRES")
	if raw == "" {
		raw = "10.7769,106.7009;21.0285,105.8542"
	}
	var out []centre
	for _, pair := range strings.Split(raw, ";") {
		lat, lng, ok := strings.Cut(pair, ",")
		la, err1 := strconv.ParseFloat(strings.TrimSpace(lat), 64)
		ln, err2 := strconv.ParseFloat(strings.TrimSpace(lng), 64)
		if ok && err1 == nil && err2 == nil {
			out = append(out, centre{la, ln})
		}
	}
	if len(out) == 0 {
		return nil, fmt.Errorf(`SEED_DEMO_CENTRES has no valid "lat,lng" pair`)
	}
	return out, nil
}

// around is a point within radiusKm of the centre, uniform over the disc.
func around(c centre, radiusKm float64) (lat, lng float64) {
	r := radiusKm * math.Sqrt(rand.Float64())
	theta := rand.Float64() * 2 * math.Pi
	return c.lat + r*math.Sin(theta)/111.32, c.lng + r*math.Cos(theta)/(111.32*math.Cos(c.lat*math.Pi/180))
}

func pickGender() enum.Gender {
	switch r := rand.Float64(); {
	case r < 0.46:
		return enum.GenderWoman
	case r < 0.92:
		return enum.GenderMan
	default:
		return enum.GenderNonbinary
	}
}

func pickInterestedIn(g enum.Gender) []string {
	w, m, n := string(enum.GenderWoman), string(enum.GenderMan), string(enum.GenderNonbinary)
	r := rand.Float64()
	switch {
	case r < 0.7:
		switch g {
		case enum.GenderMan:
			return []string{w}
		case enum.GenderWoman:
			return []string{m}
		}
		return []string{w, m}
	case r < 0.85:
		return []string{w, m}
	case r < 0.93:
		return []string{string(g)}
	default:
		return []string{w, m, n}
	}
}

func birthdayForAge(age int) time.Time {
	now := time.Now().UTC()
	return time.Date(now.Year()-age-1, now.Month(), now.Day()+1+rand.IntN(360), 0, 0, 0, 0, time.UTC)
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
			`DELETE FROM profiles WHERE user_id IN ?`,
			`DELETE FROM discovery_preferences WHERE user_id IN ?`,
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
	cs, err := centres()
	if err != nil {
		return err
	}
	if up.Bucket() == "" {
		return fmt.Errorf("S3_BUCKET is not set")
	}
	if err := removeDemoMembers(ctx, db, up, log); err != nil {
		return err
	}
	count, radius := envInt("SEED_DEMO_COUNT", 200), float64(envInt("SEED_DEMO_RADIUS_KM", 15))
	pics := &portraits{decks: map[string][]int{}, cache: map[string][]byte{}}
	lookingFor := enum.LookingForValues
	now := time.Now().UTC()
	var demoIDs []string

	for n := 0; n < count; n++ {
		gender := pickGender()
		age := 18 + rand.IntN(28)
		lat, lng := around(cs[n%len(cs)], radius)
		id := ids.New()
		var name string
		switch gender {
		case enum.GenderWoman:
			name = pick(women)
		case enum.GenderMan:
			name = pick(men)
		default:
			name = pick(neutral)
		}
		bio := pick(bios)
		locale := "en"
		if rand.Float64() < 0.6 {
			locale = "vi"
		}
		// Most members were active today, some a week or three ago, so every ordering bucket is filled.
		var idle int
		switch r := rand.Float64(); {
		case r < 0.6:
			idle = rand.IntN(24)
		case r < 0.88:
			idle = 24 + rand.IntN(144)
		default:
			idle = 168 + rand.IntN(500)
		}
		active := now.Add(-time.Duration(idle) * time.Hour)
		text := bio[0]
		if locale == "vi" {
			text = bio[1]
		}
		var company, school any
		if rand.Float64() < 0.6 {
			company = pick(companies)
		}
		if rand.Float64() < 0.5 {
			school = pick(schools)
		}

		err := db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Exec(`INSERT INTO users (id, email, is_demo, status, first_name, birthday, birthday_confirmed_at,
				gender, interested_in, lat, lng, location_updated_at, last_active_at, time_zone, locale, onboarding_completed_at, updated_at)
				VALUES (?, ?, true, 'ACTIVE', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Asia/Ho_Chi_Minh', ?, ?, ?)`,
				id, fmt.Sprintf("demo-%d@demo.boilerplate.test", n+1), name, birthdayForAge(age), now,
				string(gender), pq.StringArray(pickInterestedIn(gender)), lat, lng, active, active, locale, now, now).Error; err != nil {
				return err
			}
			if err := tx.Exec(`INSERT INTO profiles (user_id, bio, job_title, company, school, height_cm, looking_for, interests, show_gender, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				id, text, pick(jobs), company, school, 150+rand.IntN(45), string(pick(lookingFor)),
				pq.StringArray(sample(interests, 2+rand.IntN(4))), rand.Float64() < 0.9, now).Error; err != nil {
				return err
			}
			if err := tx.Exec(`INSERT INTO discovery_preferences (user_id, max_distance_km, age_min, age_max, widen_when_empty, updated_at)
				VALUES (?, ?, ?, ?, true, ?)`,
				id, pick([]int{25, 40, 60, 80, 120, 160}), max(18, age-5-rand.IntN(6)), min(80, age+5+rand.IntN(10)), now).Error; err != nil {
				return err
			}
			kinds := []string{"women", "men"}
			switch gender {
			case enum.GenderWoman:
				kinds = kinds[:1]
			case enum.GenderMan:
				kinds = kinds[1:]
			}
			for position, total := 0, 2+rand.IntN(5); position < total; position++ {
				kind := kinds[position%len(kinds)]
				bytes, err := pics.get(ctx, kind, pics.deal(kind))
				if err != nil {
					return err
				}
				fileID := ids.New()
				key := fmt.Sprintf("files/%s/%s/%s.jpg", id, strings.ToLower(string(enum.FileFeatureTypeProfilePhoto)), fileID)
				if err := upload(ctx, up, key, bytes); err != nil {
					return err
				}
				if err := tx.Exec(`INSERT INTO files (id, owner_user_id, storage_key, bucket, original_name, content_type, size, feature_type, status, updated_at)
					VALUES (?, ?, ?, ?, 'photo.jpg', 'image/jpeg', ?, ?, ?, ?)`,
					fileID, id, key, up.Bucket(), len(bytes), string(enum.FileFeatureTypeProfilePhoto), string(enum.FileStatusAttached), now).Error; err != nil {
					return err
				}
				if err := tx.Exec(`INSERT INTO photos (id, user_id, file_id, storage_key, bucket, position, width, height, content_type, size_bytes, moderation_status, moderated_at, updated_at)
					VALUES (?, ?, ?, ?, ?, ?, 512, 512, 'image/jpeg', ?, 'APPROVED', ?, ?)`,
					ids.New(), id, fileID, key, up.Bucket(), position, len(bytes), now, now).Error; err != nil {
					return err
				}
			}
			return nil
		})
		if err != nil {
			return fmt.Errorf("demo member %d: %w", n+1, err)
		}
		demoIDs = append(demoIDs, id)
		if (n+1)%20 == 0 {
			log.Info("demo members", "done", n+1, "of", count)
		}
	}
	likeDevAccount(db, demoIDs, log)
	log.Info("seeded demo members", "count", len(demoIDs))
	return nil
}

// likeDevAccount makes some demo members like the dev account, once a swipes table exists.
func likeDevAccount(db *gorm.DB, demoIDs []string, log *slog.Logger) {
	email := os.Getenv("SEED_DEV_EMAIL")
	if email == "" {
		return
	}
	var table *string
	if err := db.Raw(`SELECT to_regclass('public.swipes')::text`).Scan(&table).Error; err != nil || table == nil {
		return
	}
	var dev []string
	if err := db.Raw(`SELECT id FROM users WHERE email = ?`, email).Scan(&dev).Error; err != nil || len(dev) == 0 {
		log.Info("SEED_DEV_EMAIL has no account yet: skipped pre-likes", "email", email)
		return
	}
	for _, id := range sample(demoIDs, 15) {
		if err := db.Exec(`INSERT INTO swipes (id, swiper_id, target_id, action) VALUES (?, ?, ?, 'LIKE') ON CONFLICT DO NOTHING`,
			ids.New(), id, dev[0]).Error; err != nil {
			log.Warn("pre-likes skipped, swipes table has another shape", "err", err)
			return
		}
	}
	log.Info("demo members pre-liked the dev account")
}
