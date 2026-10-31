// Code mirrored from packages/core/src/enums/file-media.enum.ts; keep the values in sync.

package enum

// FileStatus mirrors FileStatus (packages/core enums/file-media.enum.ts).
//
// File vocabularies stored in the database and exposed in the OpenAPI document. Centralised
// because the API writes the rows and the clients build uploads from the same
// closed sets.
type FileStatus string

// FileStatus values.
const (
	FileStatusPending  FileStatus = "PENDING"
	FileStatusUploaded FileStatus = "UPLOADED"
	FileStatusAttached FileStatus = "ATTACHED"
	FileStatusDeleted  FileStatus = "DELETED"
)

// FileStatusValues lists every FileStatus.
var FileStatusValues = []FileStatus{FileStatusPending, FileStatusUploaded, FileStatusAttached, FileStatusDeleted}

// FileFeatureType mirrors FileFeatureType (packages/core enums/file-media.enum.ts).
type FileFeatureType string

// FileFeatureType values.
const (
	FileFeatureTypeProfilePhoto       FileFeatureType = "PROFILE_PHOTO"
	FileFeatureTypeChatPhoto          FileFeatureType = "CHAT_PHOTO"
	FileFeatureTypeChatVoice          FileFeatureType = "CHAT_VOICE"
	FileFeatureTypeProfileVideo       FileFeatureType = "PROFILE_VIDEO"
	FileFeatureTypeVerificationSelfie FileFeatureType = "VERIFICATION_SELFIE"
	FileFeatureTypeSupportScreenshot  FileFeatureType = "SUPPORT_SCREENSHOT"
)

// FileFeatureTypeValues lists every FileFeatureType.
var FileFeatureTypeValues = []FileFeatureType{FileFeatureTypeProfilePhoto, FileFeatureTypeChatPhoto, FileFeatureTypeChatVoice, FileFeatureTypeProfileVideo, FileFeatureTypeVerificationSelfie, FileFeatureTypeSupportScreenshot}
