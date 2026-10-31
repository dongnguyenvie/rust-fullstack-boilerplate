package http

import (
	"time"

	"api/module/photos/biz"
)

// CreateUploadOutput is the body of createPhotoUpload: where the client PUTs the bytes (PHO-3).
type CreateUploadOutput struct {
	UploadID  string            `json:"uploadId" format:"uuid" doc:"Pass back to confirmPhotoUpload after the PUT succeeds"`
	URL       string            `json:"url" doc:"Presigned PUT URL; send the same Content-Type and Content-Length"`
	Headers   map[string]string `json:"headers,omitempty" doc:"Headers the PUT must carry"`
	ExpiresAt time.Time         `json:"expiresAt"`
}

func createUploadOutputOf(u biz.MediaUpload) CreateUploadOutput {
	return CreateUploadOutput{UploadID: u.UploadID, URL: u.URL, Headers: u.Headers, ExpiresAt: u.ExpiresAt}
}

// PhotosOutput is the body of myPhotos, reorderPhotos and memberPhotos.
type PhotosOutput struct {
	Data []biz.Photo `json:"data"`
}

// DeletePhotoOutput is the body of deletePhoto.
type DeletePhotoOutput struct {
	OK bool `json:"ok"`
}
