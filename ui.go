// Package projectui:
//
//	projectapi.Config{UI: projectui.New(projectui.Config{Title: "Sok Studio"})}
//
// Routes: GET /client#code  GET /team
// Custom: Config{Client: "/my-project", Team: "/staff", CSS: ":root{--primary:#7a1f3d}", Texts: map[string]string{"Tasks": "កិច្ចការ"}}
package projectui

import (
	"bytes"
	"embed"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

//go:embed web
var web embed.FS

var pageTemplate = template.Must(template.ParseFS(web, "web/page.html"))

// Config [Public]: settings of the pages.
type Config struct {
	Client     string                    // "/client" (default), page of the client: /client#code
	Team       string                    // "/team" (default), page of the team
	Title      string                    // "Projects" (default)
	Theme      string                    // "auto" (default) | "light" | "dark"
	Scale      float64                   // 1 (default), 1.25 is bigger
	CSS        string                    // ":root{--primary:#a30}"
	Lang       string                    // "en" (default)
	Texts      map[string]string         // {"Search": "ស្វែងរក"}, English text -> your text
	LoginURL   string                    // "/login" (default), for the team
	SignedIn   func(c *gin.Context) bool // func(c) bool { _, ok := auth.CurrentUser(c); return ok }: without a login straight to LoginURL
	Contact    string                    // "/contact" (default), link for people without a role
	AccountURL string                    // "/account", an icon for the own account; "" (default) = not shown
	LogoutURL  string                    // "/api/logout", shows "Sign out"; "" (default) = not shown
	Home       string                    // "/" (default), link of the title
	Links      []Link                    // []projectui.Link{{Name: "Messages", URL: "/admin/messages"}}: other pages of your app, for managers in the left menu
	Counts     string                    // "/admin/counts": your route for managers, {"/admin/messages": "2 open"}: a card for each of Links on the dashboard
}

// Link [Public]: a page of your app in the left menu.
type Link struct{ Name, URL string }

// Module [Public]: pages for clients and the team.
type Module struct{ config Config }

// New [Public]: creates the pages.
func New(config Config) *Module {
	or := func(value *string, fallback string) {
		if *value == "" {
			*value = fallback
		}
	}
	or(&config.Client, "/client")
	or(&config.Team, "/team")
	or(&config.Title, "Projects")
	or(&config.Theme, "auto")
	or(&config.Lang, "en")
	or(&config.LoginURL, "/login")
	or(&config.Contact, "/contact")
	or(&config.Home, "/")
	if config.Scale == 0 {
		config.Scale = 1
	}
	if config.Texts == nil {
		config.Texts = map[string]string{}
	}
	return &Module{config}
}

// Mount [Public]: mounts the pages; api is the address of project-api.
func (m *Module) Mount(router gin.IRouter, api string) error {
	c := m.config
	if c.Theme != "auto" && c.Theme != "light" && c.Theme != "dark" {
		return fmt.Errorf("project-ui: unknown Theme %q", c.Theme)
	}
	if !(c.Scale >= 0.5 && c.Scale <= 3) {
		return errors.New("project-ui: Scale must be 0.5 to 3")
	}
	base := ""
	if group, ok := router.(interface{ BasePath() string }); ok {
		base = strings.TrimRight(group.BasePath(), "/")
	}
	style, err := web.ReadFile("web/project.css")
	if err != nil {
		return fmt.Errorf("project-ui: %w", err)
	}
	for path, mode := range map[string]string{c.Client: "client", c.Team: "team"} {
		var page bytes.Buffer
		if err := pageTemplate.Execute(&page, map[string]any{
			"Config": c, "Style": template.CSS(style), "CSS": template.CSS(c.CSS), "Mode": mode, "Base": base + c.Team, "Home": c.Home,
			"Settings": map[string]any{"mode": mode, "api": base + api, "client": base + c.Client, "login": c.LoginURL, "lang": c.Lang, "texts": c.Texts, "counts": c.Counts},
		}); err != nil {
			return fmt.Errorf("project-ui: %w", err)
		}
		router.GET(path, func(g *gin.Context) {
			if mode == "team" && c.SignedIn != nil && !c.SignedIn(g) {
				g.Header("Cache-Control", "no-store")
				g.Redirect(http.StatusSeeOther, c.LoginURL)
				return
			}
			g.Header("Referrer-Policy", "no-referrer")
			g.Header("X-Robots-Tag", "noindex")
			g.Data(http.StatusOK, "text/html; charset=utf-8", page.Bytes())
		})
	}
	for name, kind := range map[string]string{"project.css": "text/css; charset=utf-8", "project.js": "text/javascript; charset=utf-8"} {
		data, err := web.ReadFile("web/" + name)
		if err != nil {
			return fmt.Errorf("project-ui: %w", err)
		}
		router.GET(c.Team+"/web/"+name, func(g *gin.Context) {
			g.Header("Cache-Control", "no-cache")
			g.Header("X-Content-Type-Options", "nosniff")
			g.Data(http.StatusOK, kind, data)
		})
	}
	return nil
}
