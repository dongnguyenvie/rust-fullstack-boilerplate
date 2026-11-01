// Package http is the REST surface of the subscriptions module: plan, products, store purchase
// verification and restore, one file per operation, and the store webhooks (ENG-355).
package http

import (
	"github.com/danielgtaylor/huma/v2"

	"api/middleware"
	"api/module/subscriptions/biz"
)

const tag = "subscriptions"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

func (h *Handler) entitlements() *biz.Entitlements { return biz.NewEntitlements(h.Store, h.Deps) }

func (h *Handler) subscriptions() *biz.Subscriptions {
	return biz.NewSubscriptions(h.Store, h.Deps, h.entitlements())
}

// member is the operation of a signed-in member.
func (h *Handler) member(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerMySubscription(api)
	h.registerSubscriptionProducts(api)
	h.registerVerifyAppStorePurchase(api)
	h.registerVerifyPlayPurchase(api)
	h.registerRestorePurchases(api)
	// gen:operations
}
