package http

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"api/module/profiles/biz"
)

// registerSpotifyCallback mounts /oauth/spotify/callback (SPOTIFY_REDIRECT_URI, PRO-160). No
// member auth: `state` identifies the member.
func (h *Handler) registerSpotifyCallback(r gin.IRouter) {
	uc := biz.NewSpotifyCallback(h.Store, h.Deps)
	r.GET("/oauth/spotify/callback", func(c *gin.Context) {
		c.Redirect(http.StatusFound, uc.Run(c.Request.Context(), c.Query("code"), c.Query("state"), c.Query("error")))
	})
}
