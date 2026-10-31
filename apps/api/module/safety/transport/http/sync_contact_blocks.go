package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/safety/biz"
)

// ContactHashInput is one uploaded hash.
type ContactHashInput struct {
	Kind string `json:"kind" enum:"PHONE,EMAIL"`
	Hash string `json:"hash" pattern:"^[0-9a-f]{64}$"`
}

// SyncContactBlocksInput is SAF-48..51.
type SyncContactBlocksInput struct {
	PepperVersion string             `json:"pepperVersion"`
	Hashes        []ContactHashInput `json:"hashes" maxItems:"5000"`
}

func (h *Handler) registerSyncContactBlocks(api huma.API) {
	uc := biz.NewSyncContactBlocks(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "syncContactBlocks", Method: http.MethodPut, Path: "/safety/contact-blocks",
		Summary: "Replaces the whole set of blocked contact hashes (SAF-48..51)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *struct{ Body SyncContactBlocksInput }) (*httpx.Output[ContactBlockSummaryOutput], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		hashes := make([]biz.ContactHash, len(in.Body.Hashes))
		for i, hash := range in.Body.Hashes {
			hashes[i] = biz.ContactHash{Kind: hash.Kind, Hash: hash.Hash}
		}
		s, err := uc.Run(ctx, id, in.Body.PepperVersion, hashes)
		return httpx.Wrap(contactBlockSummaryOf(s), err)
	})
}
