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
		if path == "/x/client" && (w.Header().Get("Referrer-Policy") != "no-referrer" || strings.Contains(w.Body.String(), `id="d_role"`)) {
			t.Error("client page", w.Header())
		}
	}
	for _, wrong := range []Config{{Theme: "pink"}, {Scale: 9}} {
		if New(wrong).Mount(gin.New(), "/api/projects") == nil {
			t.Error("accepted: ", wrong)
		}
	}
}

func TestTeamNeedsLogin(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	if err := New(Config{SignedIn: func(c *gin.Context) bool { return c.GetHeader("X-User") != "" }}).Mount(r, "/api/projects"); err != nil {
		t.Fatal(err)
	}
	for _, one := range []struct {
		path, user, to string
		status         int
	}{{"/team", "", "/login", 303}, {"/team", "ann", "", 200}, {"/client", "", "", 200}} {
		q, w := httptest.NewRequest("GET", one.path, nil), httptest.NewRecorder()
		q.Header.Set("X-User", one.user)
		if r.ServeHTTP(w, q); w.Code != one.status || w.Header().Get("Location") != one.to {
			t.Error(one, w.Code, w.Header())
		}
	}
}
