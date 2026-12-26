package projectui

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestPages(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	if err := New(Config{Title: "<b>Sok", Texts: map[string]string{"Tasks": "</script>"}}).Mount(r.Group("/x"), "/api/projects"); err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{"/x/client": `id="lost"`, "/x/team": `id="apply"`, "/x/team/web/project.js": "fetch(", "/x/team/web/project.css": ":root"} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if body := w.Body.String(); w.Code != 200 || !strings.Contains(body, want) || strings.Contains(body, "<b>Sok") || strings.Contains(body, `"</script>`) {
			t.Error(path, w.Code, body[:min(len(body), 300)])
		}
		if path == "/x/client" && (w.Header().Get("Referrer-Policy") != "no-referrer" || strings.Contains(w.Body.String(), `id="h_people"`)) {
			t.Error("client page", w.Header())
		}
	}
	for _, wrong := range []Config{{Theme: "pink"}, {Scale: 9}} {
		if New(wrong).Mount(gin.New(), "/api/projects") == nil {
			t.Error("accepted: ", wrong)
		}
	}
}
