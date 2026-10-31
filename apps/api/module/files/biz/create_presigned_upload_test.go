package biz_test

import (
	"context"
	"strings"
	"testing"
	"time"

	"api/component/uploadprovider"
	"api/internal/enum"
	"api/module/files/biz"
	"api/module/files/model"
)

type uploads struct {
	uploadprovider.Provider
	puts int
}

func (u *uploads) Bucket() string { return "bucket" }

func (u *uploads) PresignPut(_ context.Context, key, _ string, _ int64, ttl time.Duration) (uploadprovider.PutRequest, error) {
	u.puts++
	return uploadprovider.PutRequest{URL: "https://s3/" + key, Method: "PUT", ExpiresAt: time.Now().Add(ttl)}, nil
}

type fileStore struct{ rows []model.File }

func (s *fileStore) Create(_ context.Context, f model.File) error {
	s.rows = append(s.rows, f)
	return nil
}

func TestPresignCaps(t *testing.T) {
	const mb = 1024 * 1024
	cases := []struct {
		name    string
		feature enum.FileFeatureType
		ctype   string
		size    int
		ok      bool
	}{
		{"gallery photo at the cap", enum.FileFeatureTypeProfilePhoto, "image/jpeg", 10 * mb, true},
		{"gallery photo over the cap", enum.FileFeatureTypeProfilePhoto, "image/jpeg", 10*mb + 1, false},
		{"chat photo heic", enum.FileFeatureTypeChatPhoto, "image/heic", mb, true},
		{"chat photo over the cap", enum.FileFeatureTypeChatPhoto, "image/png", 10*mb + 1, false},
		{"screenshot at its cap", enum.FileFeatureTypeSupportScreenshot, "image/png", 5 * mb, true},
		{"screenshot over its cap", enum.FileFeatureTypeSupportScreenshot, "image/png", 5*mb + 1, false},
		{"photo feature rejects a pdf", enum.FileFeatureTypeChatPhoto, "application/pdf", mb, false},
		{"unknown content type", enum.FileFeatureTypeProfilePhoto, "video/mp4", mb, false},
		{"empty file", enum.FileFeatureTypeProfilePhoto, "image/jpeg", 0, false},
		{"over the request cap", enum.FileFeatureTypeProfilePhoto, "image/jpeg", 20*mb + 1, false},
	}
	for _, c := range cases {
		st, up := &fileStore{}, &uploads{}
		uc := biz.NewCreatePresignedUpload(st, biz.Deps{Uploads: up})
		_, err := uc.Run(context.Background(), "u1", biz.PresignInput{
			Filename: "a.jpg", ContentType: c.ctype, FileSize: c.size, FeatureType: c.feature,
		})
		if c.ok != (err == nil) {
			t.Errorf("%s: err = %v, want ok = %v", c.name, err, c.ok)
		}
		if !c.ok && (len(st.rows) != 0 || up.puts != 0) {
			t.Errorf("%s: a refused request left a row or a presign", c.name)
		}
	}
}

func TestPresignKeyAndPublic(t *testing.T) {
	st, up := &fileStore{}, &uploads{}
	uc := biz.NewCreatePresignedUpload(st, biz.Deps{Uploads: up})
	in := biz.PresignInput{Filename: "My Photo!.JPG", ContentType: "image/jpeg", FileSize: 1000, IsPublic: true}

	in.FeatureType = enum.FileFeatureTypeProfilePhoto
	p, err := uc.Run(context.Background(), "u1", in)
	if err != nil {
		t.Fatal(err)
	}
	if !p.File.IsPublic || p.File.Status != enum.FileStatusPending || !strings.HasPrefix(p.File.StorageKey, "files/u1/profile_photo/") || !strings.HasSuffix(p.File.StorageKey, ".JPG") {
		t.Fatalf("file = %+v", p.File)
	}

	// every other feature stays private whatever the request says (ENG-81)
	in.FeatureType = enum.FileFeatureTypeChatPhoto
	p, err = uc.Run(context.Background(), "u1", in)
	if err != nil || p.File.IsPublic {
		t.Fatalf("chat photo public = %v, err = %v", p.File.IsPublic, err)
	}
}
