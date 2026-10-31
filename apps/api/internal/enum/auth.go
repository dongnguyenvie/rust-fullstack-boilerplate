// Code mirrored from packages/core/src/enums/auth.enum.ts; keep the values in sync.

package enum

// AuthProvider mirrors AuthProvider (packages/core enums/auth.enum.ts).
//
// How a member signs in.
type AuthProvider string

// AuthProvider values.
const (
	AuthProviderEmail    AuthProvider = "EMAIL"
	AuthProviderGoogle   AuthProvider = "GOOGLE"
	AuthProviderApple    AuthProvider = "APPLE"
	AuthProviderPhone    AuthProvider = "PHONE"
	AuthProviderFacebook AuthProvider = "FACEBOOK"
)

// AuthProviderValues lists every AuthProvider.
var AuthProviderValues = []AuthProvider{AuthProviderEmail, AuthProviderGoogle, AuthProviderApple, AuthProviderPhone, AuthProviderFacebook}

// FacebookTokenKind mirrors FacebookTokenKind (packages/core enums/auth.enum.ts).
//
// What a client sends to `signInWithFacebook` (ACC-170): a Graph access token or an iOS Limited Login OIDC token.
type FacebookTokenKind string

// FacebookTokenKind values.
const (
	FacebookTokenKindAccessToken  FacebookTokenKind = "ACCESS_TOKEN"
	FacebookTokenKindLimitedLogin FacebookTokenKind = "LIMITED_LOGIN"
)

// FacebookTokenKindValues lists every FacebookTokenKind.
var FacebookTokenKindValues = []FacebookTokenKind{FacebookTokenKindAccessToken, FacebookTokenKindLimitedLogin}

// DevicePlatform mirrors DevicePlatform (packages/core enums/auth.enum.ts).
type DevicePlatform string

// DevicePlatform values.
const (
	DevicePlatformIos     DevicePlatform = "IOS"
	DevicePlatformAndroid DevicePlatform = "ANDROID"
	DevicePlatformWeb     DevicePlatform = "WEB"
)

// DevicePlatformValues lists every DevicePlatform.
var DevicePlatformValues = []DevicePlatform{DevicePlatformIos, DevicePlatformAndroid, DevicePlatformWeb}

// LegalDocumentType mirrors LegalDocumentType (packages/core enums/auth.enum.ts).
//
// APP-8: legal documents that carry a published version. Community Guidelines are never accepted separately (APP-12).
type LegalDocumentType string

// LegalDocumentType values.
const (
	LegalDocumentTypeTerms               LegalDocumentType = "TERMS"
	LegalDocumentTypePrivacy             LegalDocumentType = "PRIVACY"
	LegalDocumentTypeCommunityGuidelines LegalDocumentType = "COMMUNITY_GUIDELINES"
)

// LegalDocumentTypeValues lists every LegalDocumentType.
var LegalDocumentTypeValues = []LegalDocumentType{LegalDocumentTypeTerms, LegalDocumentTypePrivacy, LegalDocumentTypeCommunityGuidelines}

// ConsentDocument mirrors ConsentDocument (packages/core enums/auth.enum.ts).
//
// Legal documents a member consents to: the subset of LegalDocumentType with the same values.
type ConsentDocument string

// ConsentDocument values.
const (
	ConsentDocumentTerms   ConsentDocument = "TERMS"
	ConsentDocumentPrivacy ConsentDocument = "PRIVACY"
)

// ConsentDocumentValues lists every ConsentDocument.
var ConsentDocumentValues = []ConsentDocument{ConsentDocumentTerms, ConsentDocumentPrivacy}

// MemberStatus mirrors MemberStatus (packages/core enums/auth.enum.ts).
//
// Member lifecycle, see specs/boilerplate/accounts.md "Member status".
type MemberStatus string

// MemberStatus values.
const (
	MemberStatusOnboarding MemberStatus = "ONBOARDING"
	MemberStatusActive     MemberStatus = "ACTIVE"
	MemberStatusPaused     MemberStatus = "PAUSED"
	MemberStatusHidden     MemberStatus = "HIDDEN"
	MemberStatusSuspended  MemberStatus = "SUSPENDED"
	MemberStatusBanned     MemberStatus = "BANNED"
	MemberStatusDeleted    MemberStatus = "DELETED"
)

// MemberStatusValues lists every MemberStatus.
var MemberStatusValues = []MemberStatus{MemberStatusOnboarding, MemberStatusActive, MemberStatusPaused, MemberStatusHidden, MemberStatusSuspended, MemberStatusBanned, MemberStatusDeleted}
