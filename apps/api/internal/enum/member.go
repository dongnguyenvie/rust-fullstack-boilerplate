// Code mirrored from packages/core/src/enums/member.enum.ts; keep the values in sync.

package enum

// Gender mirrors Gender (packages/core enums/member.enum.ts).
//
// PRO-5 / PRO-6: a member's gender and the genders they want to meet.
type Gender string

// Gender values.
const (
	GenderWoman     Gender = "WOMAN"
	GenderMan       Gender = "MAN"
	GenderNonbinary Gender = "NONBINARY"
)

// GenderValues lists every Gender.
var GenderValues = []Gender{GenderWoman, GenderMan, GenderNonbinary}

// OnboardingStep mirrors OnboardingStep (packages/core enums/member.enum.ts).
//
// ACC-180: the onboarding step; `NAME` until the first name is saved, then `DONE`.
type OnboardingStep string

// OnboardingStep values.
const (
	OnboardingStepName OnboardingStep = "NAME"
	OnboardingStepDone OnboardingStep = "DONE"
)

// OnboardingStepValues lists every OnboardingStep.
var OnboardingStepValues = []OnboardingStep{OnboardingStepName, OnboardingStepDone}

// Locale mirrors Locale (packages/core enums/member.enum.ts).
//
// UI and email language; default `EN` (SUMMARY decision 4).
type Locale string

// Locale values.
const (
	LocaleEn Locale = "en"
	LocaleVi Locale = "vi"
)

// LocaleValues lists every Locale.
var LocaleValues = []Locale{LocaleEn, LocaleVi}

// DataExportStatus mirrors DataExportStatus (packages/core enums/member.enum.ts).
//
// ACC-140..145: personal data export.
type DataExportStatus string

// DataExportStatus values.
const (
	DataExportStatusPending DataExportStatus = "PENDING"
	DataExportStatusReady   DataExportStatus = "READY"
	DataExportStatusFailed  DataExportStatus = "FAILED"
	DataExportStatusExpired DataExportStatus = "EXPIRED"
)

// DataExportStatusValues lists every DataExportStatus.
var DataExportStatusValues = []DataExportStatus{DataExportStatusPending, DataExportStatusReady, DataExportStatusFailed, DataExportStatusExpired}
