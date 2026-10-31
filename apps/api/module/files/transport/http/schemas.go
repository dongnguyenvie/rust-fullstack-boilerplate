package http

import (
	"api/internal/enum"
	"api/module/files/biz"
	"api/module/files/model"
)

// File is a file as clients see it.
type File struct {
	ID           string               `json:"id"`
	Key          string               `json:"key"`
	Bucket       string               `json:"bucket"`
	OriginalName string               `json:"originalName"`
	ContentType  string               `json:"contentType"`
	Size         int                  `json:"size"`
	FeatureType  enum.FileFeatureType `json:"featureType" enum:"PROFILE_PHOTO,CHAT_PHOTO,CHAT_VOICE,PROFILE_VIDEO,VERIFICATION_SELFIE,SUPPORT_SCREENSHOT"`
	IsPublic     bool                 `json:"isPublic"`
	Status       enum.FileStatus      `json:"status" enum:"PENDING,UPLOADED,ATTACHED,DELETED"`
	URL          *string              `json:"url,omitempty" doc:"Public URL; only for public files"`
	ETag         *string              `json:"etag"`
}

// fileOf maps a row.
func fileOf(d biz.Deps, f model.File) File {
	out := File{
		ID: f.ID, Key: f.StorageKey, Bucket: f.Bucket, OriginalName: f.OriginalName, ContentType: f.ContentType,
		Size: f.Size, FeatureType: f.FeatureType, IsPublic: f.IsPublic, Status: f.Status, ETag: f.ETag,
	}
	if u := biz.PublicURL(d, f); u != "" {
		out.URL = &u
	}
	return out
}
