package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/module/photos/biz"
)

// MyPhotosOutput is the body of myPhotos and reorderPhotos.
type MyPhotosOutput struct {
	Photos []biz.Photo `json:"photos"`
}

// CreatePhotoUploadInput asks for an upload slot.
type CreatePhotoUploadInput struct {
	ContentType string `json:"contentType" enum:"image/jpeg,image/png,image/webp,image/heic"`
	SizeBytes   int    `json:"sizeBytes" minimum:"1" maximum:"10485760"`
}

// CreateUploadOutput is the body of createPhotoUpload and createVideoUpload.
type CreateUploadOutput struct {
	Upload biz.MediaUpload `json:"upload"`
}

// ConfirmPhotoUploadInput is step 2 of a photo upload.
type ConfirmPhotoUploadInput struct {
	UploadID string `json:"uploadId" format:"uuid"`
	Width    int    `json:"width" minimum:"1" maximum:"20000"`
	Height   int    `json:"height" minimum:"1" maximum:"20000"`
	Position *int   `json:"position,omitempty" minimum:"0" maximum:"8" doc:"Intended 0-based slot; later photos shift down. Omitted or too large means last, so parallel uploads keep their order"`
}

// PhotoOutput is the body of confirmPhotoUpload.
type PhotoOutput struct {
	Photo biz.Photo `json:"photo"`
}

// ReorderPhotosInput is the member's complete photo set in the new order (PRO-22).
type ReorderPhotosInput struct {
	PhotoIDs []string `json:"photoIds" maxItems:"9" uniqueItems:"true"`
}

type photoPath struct {
	ID string `path:"id" format:"uuid"`
}

func (h *Handler) registerPhotos(api huma.API) {
	huma.Register(api, h.op(api, "myPhotos", get, "/photos", "The signed-in member's photos, every moderation status, in order"),
		func(ctx context.Context, _ *struct{}) (*output[MyPhotosOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			photos, err := h.Svc.MyPhotos(ctx, userID)
			return wrap(MyPhotosOutput{Photos: photos}, err)
		})

	huma.Register(api, h.op(api, "createPhotoUpload", post, "/photos/uploads", "Step 1: a presigned PUT URL for a new photo (PRO-20, PRO-21)"),
		func(ctx context.Context, in *struct{ Body CreatePhotoUploadInput }) (*output[CreateUploadOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			up, err := h.Svc.CreatePhotoUpload(ctx, userID, in.Body.ContentType, in.Body.SizeBytes)
			return wrap(CreateUploadOutput{Upload: up}, err)
		})

	huma.Register(api, h.op(api, "confirmPhotoUpload", post, "/photos", "Step 2: after the PUT, creates the photo at its slot, pending moderation. Idempotent"),
		func(ctx context.Context, in *struct{ Body ConfirmPhotoUploadInput }) (*output[PhotoOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			p, err := h.Svc.ConfirmPhotoUpload(ctx, userID, biz.ConfirmPhotoInput{
				UploadID: in.Body.UploadID, Width: in.Body.Width, Height: in.Body.Height, Position: in.Body.Position,
			})
			return wrap(PhotoOutput{Photo: p}, err)
		})

	huma.Register(api, h.op(api, "reorderPhotos", put, "/photos/order", "Takes the complete ordered list of the member's photo ids (PRO-22)"),
		func(ctx context.Context, in *struct{ Body ReorderPhotosInput }) (*output[MyPhotosOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			photos, err := h.Svc.ReorderPhotos(ctx, userID, in.Body.PhotoIDs)
			return wrap(MyPhotosOutput{Photos: photos}, err)
		})

	huma.Register(api, h.op(api, "deletePhoto", del, "/photos/{id}", "Deletes a photo; after onboarding at least 2 usable photos stay (PRO-23)"),
		func(ctx context.Context, in *photoPath) (*output[DeleteMediaOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(DeleteMediaOutput{OK: true}, h.Svc.DeletePhoto(ctx, userID, in.ID))
		})
}
