// Code mirrored from packages/core/src/enums/marketing.enum.ts; keep the values in sync.

package enum

// MarketingConsentSource mirrors MarketingConsentSource (packages/core enums/marketing.enum.ts).
//
// MKT-3: where a consent change came from. Persisted; add values, never rename.
type MarketingConsentSource string

// MarketingConsentSource values.
const (
	MarketingConsentSourceSettings        MarketingConsentSource = "SETTINGS"
	MarketingConsentSourceOnboarding      MarketingConsentSource = "ONBOARDING"
	MarketingConsentSourceUnsubscribeLink MarketingConsentSource = "UNSUBSCRIBE_LINK"
	MarketingConsentSourceOneClick        MarketingConsentSource = "ONE_CLICK"
	MarketingConsentSourceBounce          MarketingConsentSource = "BOUNCE"
	MarketingConsentSourceComplaint       MarketingConsentSource = "COMPLAINT"
)

// MarketingConsentSourceValues lists every MarketingConsentSource.
var MarketingConsentSourceValues = []MarketingConsentSource{MarketingConsentSourceSettings, MarketingConsentSourceOnboarding, MarketingConsentSourceUnsubscribeLink, MarketingConsentSourceOneClick, MarketingConsentSourceBounce, MarketingConsentSourceComplaint}

// CampaignSegment mirrors CampaignSegment (packages/core enums/marketing.enum.ts).
//
// MKT-8.
type CampaignSegment string

// CampaignSegment values.
const (
	CampaignSegmentAllOptedIn           CampaignSegment = "ALL_OPTED_IN"
	CampaignSegmentInactive14Days       CampaignSegment = "INACTIVE_14_DAYS"
	CampaignSegmentInactive30Days       CampaignSegment = "INACTIVE_30_DAYS"
	CampaignSegmentOnboardingUnfinished CampaignSegment = "ONBOARDING_UNFINISHED"
)

// CampaignSegmentValues lists every CampaignSegment.
var CampaignSegmentValues = []CampaignSegment{CampaignSegmentAllOptedIn, CampaignSegmentInactive14Days, CampaignSegmentInactive30Days, CampaignSegmentOnboardingUnfinished}

// CampaignStatus mirrors CampaignStatus (packages/core enums/marketing.enum.ts).
//
// MKT-11.
type CampaignStatus string

// CampaignStatus values.
const (
	CampaignStatusDraft     CampaignStatus = "DRAFT"
	CampaignStatusScheduled CampaignStatus = "SCHEDULED"
	CampaignStatusSending   CampaignStatus = "SENDING"
	CampaignStatusSent      CampaignStatus = "SENT"
	CampaignStatusCancelled CampaignStatus = "CANCELLED"
)

// CampaignStatusValues lists every CampaignStatus.
var CampaignStatusValues = []CampaignStatus{CampaignStatusDraft, CampaignStatusScheduled, CampaignStatusSending, CampaignStatusSent, CampaignStatusCancelled}
