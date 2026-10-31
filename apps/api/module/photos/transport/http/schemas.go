package http

import (
	"time"

	"api/module/photos/biz"
)

// MediaUpload is step 1 of a photo or video upload (shared by both, ENG-65).
type MediaUpload struct {
	UploadID  string    `json:"uploadId" format:"uuid" doc:"Pass back to the matching confirm operation after the PUT succeeds"`
	UploadURL string    `json:"uploadUrl" doc:"Presigned PUT URL; send the same Content-Type and Content-Length"`
	ExpiresAt time.Time `json:"expiresAt"`
}

func mediaUploadOf(u biz.MediaUpload) MediaUpload {
	return MediaUpload{UploadID: u.UploadID, UploadURL: u.UploadURL, ExpiresAt: u.ExpiresAt}
}

// CreateUploadOutput is the body of createPhotoUpload and createVideoUpload.
type CreateUploadOutput struct {
	Upload MediaUpload `json:"upload"`
}

// DeleteMediaOutput is the body of deletePhoto and deleteVideo.
type DeleteMediaOutput struct {
	OK bool `json:"ok"`
}
