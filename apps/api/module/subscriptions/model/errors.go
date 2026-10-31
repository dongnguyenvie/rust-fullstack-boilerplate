package model

import (
	"net/http"

	"api/common/apperror"
)

// Errors of the subscriptions module (packages/core SubscriptionErrorCode).
var (
	ErrInvalidPurchase                 = apperror.New(http.StatusBadRequest, apperror.CodeInvalidPurchase, "")
	ErrUnknownProduct                  = apperror.New(http.StatusBadRequest, apperror.CodeUnknownProduct, "")
	ErrPurchaseBelongsToAnotherAccount = apperror.New(http.StatusConflict, apperror.CodePurchaseBelongsToAnotherAccount, "")
	ErrStoreUnavailable                = apperror.New(http.StatusServiceUnavailable, apperror.CodeStoreUnavailable, "")
	ErrStoreNotSupported               = apperror.New(http.StatusBadRequest, apperror.CodeStoreNotSupported, "")
	ErrPromoCodeInvalid                = apperror.New(http.StatusBadRequest, apperror.CodePromoCodeInvalid, "")
	ErrPromoCodeAlreadyRedeemed        = apperror.New(http.StatusConflict, apperror.CodePromoCodeAlreadyRedeemed, "")
	ErrTooManyAttempts                 = apperror.New(http.StatusTooManyRequests, apperror.CodeTooManyAttempts, "")
	ErrInviteCodeInvalid               = apperror.New(http.StatusBadRequest, apperror.CodeInviteCodeInvalid, "")
	ErrInviteAlreadyApplied            = apperror.New(http.StatusConflict, apperror.CodeInviteAlreadyApplied, "")
	ErrInviteWindowClosed              = apperror.New(http.StatusBadRequest, apperror.CodeInviteWindowClosed, "")
	ErrInviteSelf                      = apperror.New(http.StatusBadRequest, apperror.CodeInviteSelf, "")
	ErrInviteDeviceMatch               = apperror.New(http.StatusBadRequest, apperror.CodeInviteDeviceMatch, "")
	ErrNotFound                        = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
)
