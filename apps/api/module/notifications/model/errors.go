// Package model holds the entities, limits, errors, events and jobs of the notifications module.
package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the module.
var (
	ErrInvalidPushToken        = apperror.New(http.StatusBadRequest, apperror.CodeInvalidPushToken, "")
	ErrCampaignNotFound        = apperror.New(http.StatusBadRequest, apperror.CodeCampaignNotFound, "")
	ErrCampaignNotEditable     = apperror.New(http.StatusBadRequest, apperror.CodeCampaignNotEditable, "")
	ErrInvalidSchedule         = apperror.New(http.StatusBadRequest, apperror.CodeInvalidSchedule, "")
	ErrInvalidUnsubscribeToken = apperror.New(http.StatusBadRequest, apperror.CodeInvalidUnsubscribeToken, "")
	ErrNoTestRecipient         = apperror.New(http.StatusBadRequest, apperror.CodeNoTestRecipient, "")
)
