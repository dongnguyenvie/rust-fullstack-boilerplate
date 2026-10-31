// Package model holds the profiles module's entities, errors, events, jobs and constants.
package model

import (
	"fmt"
	"net/http"

	"api/common/apperror"
)

// Errors of the profiles module (packages/core ProfileErrorCode).
var (
	ErrInvalidAgeRange     = apperror.New(http.StatusBadRequest, apperror.CodeInvalidAgeRange, "age range is 18–80 and min ≤ max")
	ErrInvalidDistance     = apperror.New(http.StatusBadRequest, apperror.CodeInvalidDistance, "distance is 2–160 km")
	ErrOnboardingRequired  = apperror.New(http.StatusForbidden, apperror.CodeOnboardingRequired, "")
	ErrPauseNotAllowed     = apperror.New(http.StatusConflict, apperror.CodePauseNotAllowed, "")
	ErrNotFound            = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrSpotifyNotConnected = apperror.New(http.StatusConflict, apperror.CodeSpotifyNotConnected, "")
	ErrSpotifyUnavailable  = apperror.New(http.StatusBadGateway, apperror.CodeSpotifyUnavailable, "")
)

// InvalidField is INVALID_PROFILE_FIELD for field (with its limit when max > 0).
func InvalidField(field string, max int) *apperror.Error {
	e := apperror.New(http.StatusBadRequest, apperror.CodeInvalidProfileField, "")
	if max > 0 {
		return e.WithDetails(apperror.FieldError{Location: field, Message: fmt.Sprintf("at most %d characters", max), Value: max})
	}
	return e.WithDetails(apperror.FieldError{Location: field})
}

// InvalidInterest is INVALID_INTEREST naming the unknown keys, or the limit when keys is empty.
func InvalidInterest(keys []string) *apperror.Error {
	e := apperror.New(http.StatusBadRequest, apperror.CodeInvalidInterest, "")
	if len(keys) == 0 {
		return e.WithDetails(apperror.FieldError{Location: "interests", Message: fmt.Sprintf("at most %d", InterestsMax), Value: InterestsMax})
	}
	return e.WithDetails(apperror.FieldError{Location: "interests", Message: "unknown keys", Value: keys})
}

// InvalidPrompt is INVALID_PROMPT naming the key, or the limit when key is empty.
func InvalidPrompt(key string) *apperror.Error {
	e := apperror.New(http.StatusBadRequest, apperror.CodeInvalidPrompt, "")
	if key == "" {
		return e.WithDetails(apperror.FieldError{Location: "prompts", Message: fmt.Sprintf("at most %d", PromptAnswersMax), Value: PromptAnswersMax})
	}
	return e.WithDetails(apperror.FieldError{Location: "prompts", Message: "unknown or repeated key", Value: key})
}

// EntitlementRequired is ENTITLEMENT_REQUIRED naming the paid feature (DIS-85, DIS-90).
func EntitlementRequired(feature string) *apperror.Error {
	return apperror.New(http.StatusForbidden, apperror.CodeEntitlementRequired, "").WithExtra("entitlement", feature)
}

// TextContactInfo is TEXT_CONTACT_INFO: field carries contact info matched by rule (PRO-74).
func TextContactInfo(field, rule string) *apperror.Error {
	return apperror.New(http.StatusBadRequest, apperror.CodeTextContactInfo, "").
		WithDetails(apperror.FieldError{Location: field, Message: "rule", Value: rule})
}
