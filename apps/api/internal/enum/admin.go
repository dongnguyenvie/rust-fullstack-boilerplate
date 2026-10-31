// Code mirrored from packages/core/src/enums/admin.enum.ts; keep the values in sync.

package enum

// AdminStatus mirrors AdminStatus (packages/core enums/admin.enum.ts).
//
// Admin console vocabularies: staff accounts and the metrics dashboard (admin.md).
// Stored as strings in the database and exposed as OpenAPI string enums by the API.
type AdminStatus string

// AdminStatus values.
const (
	AdminStatusActive   AdminStatus = "ACTIVE"
	AdminStatusDisabled AdminStatus = "DISABLED"
)

// AdminStatusValues lists every AdminStatus.
var AdminStatusValues = []AdminStatus{AdminStatusActive, AdminStatusDisabled}

// AdminMetric mirrors AdminMetric (packages/core enums/admin.enum.ts).
//
// Metrics of the admin dashboard (admin.md "Metrics dashboard"). The value is stored in `daily_metrics.metric`.
type AdminMetric string

// AdminMetric values.
const (
	AdminMetricDau                   AdminMetric = "DAU"
	AdminMetricWau                   AdminMetric = "WAU"
	AdminMetricMau                   AdminMetric = "MAU"
	AdminMetricSignUps               AdminMetric = "SIGN_UPS"
	AdminMetricOnboardingCompletions AdminMetric = "ONBOARDING_COMPLETIONS"
	AdminMetricSwipes                AdminMetric = "SWIPES"
	AdminMetricMatches               AdminMetric = "MATCHES"
	AdminMetricFirstMessages         AdminMetric = "FIRST_MESSAGES"
	AdminMetricMessages              AdminMetric = "MESSAGES"
	AdminMetricReports               AdminMetric = "REPORTS"
	AdminMetricBans                  AdminMetric = "BANS"
	AdminMetricActiveSubscriptions   AdminMetric = "ACTIVE_SUBSCRIPTIONS"
	AdminMetricRevenue               AdminMetric = "REVENUE"
)

// AdminMetricValues lists every AdminMetric.
var AdminMetricValues = []AdminMetric{AdminMetricDau, AdminMetricWau, AdminMetricMau, AdminMetricSignUps, AdminMetricOnboardingCompletions, AdminMetricSwipes, AdminMetricMatches, AdminMetricFirstMessages, AdminMetricMessages, AdminMetricReports, AdminMetricBans, AdminMetricActiveSubscriptions, AdminMetricRevenue}

// MetricAggregation mirrors MetricAggregation (packages/core enums/admin.enum.ts).
//
// How a metric's daily values make the period value of a KPI tile.
type MetricAggregation string

// MetricAggregation values.
const (
	MetricAggregationSum     MetricAggregation = "SUM"
	MetricAggregationAverage MetricAggregation = "AVERAGE"
	MetricAggregationLast    MetricAggregation = "LAST"
)

// MetricAggregationValues lists every MetricAggregation.
var MetricAggregationValues = []MetricAggregation{MetricAggregationSum, MetricAggregationAverage, MetricAggregationLast}
