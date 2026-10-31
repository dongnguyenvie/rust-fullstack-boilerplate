package middleware

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func preflight(t *testing.T, origin, reqHeaders string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(CORS([]string{"http://localhost:3000/", "https://app.example.com"}))
	r.GET("/v1/app/status", func(c *gin.Context) { c.Status(http.StatusOK) })

	req := httptest.NewRequestWithContext(context.Background(), http.MethodOptions, "/v1/app/status", nil)
	req.Header.Set("Origin", origin)
	req.Header.Set("Access-Control-Request-Method", http.MethodGet)
	req.Header.Set("Access-Control-Request-Headers", reqHeaders)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestCORSPreflightAllowsClientDeviceHeaders(t *testing.T) {
	w := preflight(t, "http://localhost:3000", "x-platform,x-device-id,x-app-version,content-type,authorization,accept-language")
	if w.Code != http.StatusNoContent {
		t.Fatalf("status = %d, want 204", w.Code)
	}
	if got := w.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:3000" {
		t.Fatalf("Allow-Origin = %q", got)
	}
	allowed := w.Header().Get("Access-Control-Allow-Headers")
	for _, h := range []string{"Authorization", "Content-Type", "Accept", "Accept-Language", "X-Request-Id", "X-Device-Id", "X-Platform", "X-App-Version"} {
		if !strings.Contains(allowed, h) {
			t.Errorf("Access-Control-Allow-Headers %q misses %s", allowed, h)
		}
	}
}

func TestCORSPreflightRejectsUnknownOrigin(t *testing.T) {
	w := preflight(t, "https://evil.example.com", "x-platform")
	if got := w.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("Allow-Origin = %q for an origin outside CORS_ALLOWED_ORIGINS", got)
	}
	if got := w.Header().Get("Access-Control-Allow-Headers"); got != "" {
		t.Fatalf("Allow-Headers = %q for an origin outside CORS_ALLOWED_ORIGINS", got)
	}
}
