// Package enum mirrors the enums of packages/core the API needs, with the same string values
// (packages/core stays the source for clients). Values are persisted: changing one is a migration.
package enum

// AuthProvider is how a member signs in (identities.provider).
type AuthProvider string

// AuthProvider values.
const (
	AuthProviderEmail    AuthProvider = "EMAIL"
	AuthProviderGoogle   AuthProvider = "GOOGLE"
	AuthProviderApple    AuthProvider = "APPLE"
	AuthProviderPhone    AuthProvider = "PHONE"
	AuthProviderFacebook AuthProvider = "FACEBOOK"
)

// FacebookTokenKind is the kind of token the Facebook SDK returned.
type FacebookTokenKind string

// FacebookTokenKind values.
const (
	FacebookTokenAccess       FacebookTokenKind = "ACCESS_TOKEN"
	FacebookTokenLimitedLogin FacebookTokenKind = "LIMITED_LOGIN"
)

// DevicePlatform is the client platform of a session, push token or support request.
type DevicePlatform string

// DevicePlatform values.
const (
	DevicePlatformIOS     DevicePlatform = "IOS"
	DevicePlatformAndroid DevicePlatform = "ANDROID"
	DevicePlatformWeb     DevicePlatform = "WEB"
)

// LegalDocumentType is a published legal document.
type LegalDocumentType string

// LegalDocumentType values.
const (
	LegalDocumentTerms               LegalDocumentType = "TERMS"
	LegalDocumentPrivacy             LegalDocumentType = "PRIVACY"
	LegalDocumentCommunityGuidelines LegalDocumentType = "COMMUNITY_GUIDELINES"
)

// ConsentDocuments are the documents a member accepts at sign-up.
var ConsentDocuments = []LegalDocumentType{LegalDocumentTerms, LegalDocumentPrivacy}

// MemberStatus is the lifecycle of a member (users.status).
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

// Locale is an app language.
type Locale string

// Locale values; EN is the default.
const (
	LocaleEN Locale = "en"
	LocaleVI Locale = "vi"
)

// DataExportStatus is the state of a personal-data export.
type DataExportStatus string

// DataExportStatus values.
const (
	DataExportPending DataExportStatus = "PENDING"
	DataExportReady   DataExportStatus = "READY"
	DataExportFailed  DataExportStatus = "FAILED"
	DataExportExpired DataExportStatus = "EXPIRED"
)

// AdminStatus is the state of a staff account.
type AdminStatus string

// AdminStatus values.
const (
	AdminStatusActive   AdminStatus = "ACTIVE"
	AdminStatusDisabled AdminStatus = "DISABLED"
)

// AdminMetric is a daily product aggregate of the admin dashboard (trimmed to the kept modules).
type AdminMetric string

// AdminMetric values.
const (
	AdminMetricDAU                   AdminMetric = "DAU"
	AdminMetricWAU                   AdminMetric = "WAU"
	AdminMetricMAU                   AdminMetric = "MAU"
	AdminMetricSignUps               AdminMetric = "SIGN_UPS"
	AdminMetricOnboardingCompletions AdminMetric = "ONBOARDING_COMPLETIONS"
)

// MetricAggregation is how a metric is combined over a range.
type MetricAggregation string

// MetricAggregation values.
const (
	MetricAggregationSum     MetricAggregation = "SUM"
	MetricAggregationAverage MetricAggregation = "AVERAGE"
	MetricAggregationLast    MetricAggregation = "LAST"
)

// SupportCategory is the topic of a support request.
type SupportCategory string

// SupportCategory values.
const (
	SupportCategoryAccount  SupportCategory = "ACCOUNT"
	SupportCategoryBilling  SupportCategory = "BILLING"
	SupportCategorySafety   SupportCategory = "SAFETY"
	SupportCategoryBug      SupportCategory = "BUG"
	SupportCategoryFeedback SupportCategory = "FEEDBACK"
	SupportCategoryOther    SupportCategory = "OTHER"
)

// SupportRequestStatus is the state of a support request.
type SupportRequestStatus string

// SupportRequestStatus values.
const (
	SupportRequestOpen   SupportRequestStatus = "OPEN"
	SupportRequestClosed SupportRequestStatus = "CLOSED"
)

// MarketingConsentSource is where a marketing consent change came from.
type MarketingConsentSource string

// MarketingConsentSource values.
const (
	MarketingConsentSettings        MarketingConsentSource = "SETTINGS"
	MarketingConsentOnboarding      MarketingConsentSource = "ONBOARDING"
	MarketingConsentUnsubscribeLink MarketingConsentSource = "UNSUBSCRIBE_LINK"
	MarketingConsentOneClick        MarketingConsentSource = "ONE_CLICK"
	MarketingConsentBounce          MarketingConsentSource = "BOUNCE"
	MarketingConsentComplaint       MarketingConsentSource = "COMPLAINT"
)

// CampaignSegment is the audience of a marketing campaign.
type CampaignSegment string

// CampaignSegment values.
const (
	CampaignSegmentAllOptedIn     CampaignSegment = "ALL_OPTED_IN"
	CampaignSegmentInactive14Days CampaignSegment = "INACTIVE_14_DAYS"
	CampaignSegmentInactive30Days CampaignSegment = "INACTIVE_30_DAYS"
)

// CampaignStatus is the state of a marketing campaign.
type CampaignStatus string

// CampaignStatus values.
const (
	CampaignStatusDraft     CampaignStatus = "DRAFT"
	CampaignStatusScheduled CampaignStatus = "SCHEDULED"
	CampaignStatusSending   CampaignStatus = "SENDING"
	CampaignStatusSent      CampaignStatus = "SENT"
	CampaignStatusCancelled CampaignStatus = "CANCELLED"
)

// FileStatus is the state of an uploaded file.
type FileStatus string

// FileStatus values.
const (
	FileStatusPending  FileStatus = "PENDING"
	FileStatusUploaded FileStatus = "UPLOADED"
	FileStatusAttached FileStatus = "ATTACHED"
	FileStatusDeleted  FileStatus = "DELETED"
)

// FileFeatureType is the feature that owns a file (trimmed to the kept features).
type FileFeatureType string

// FileFeatureType values.
const (
	FileFeatureSupportScreenshot FileFeatureType = "SUPPORT_SCREENSHOT"
)
