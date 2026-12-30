// Demo of project-ui: go run ./example, then open http://127.0.0.1:8126
package main

import (
	_ "embed"
	"html/template"
	"log"
	"net/http"
	"time"

	projectui "github.com/SORNISITH/project-ui"
	themeui "github.com/SORNISITH/theme-ui"
	"github.com/gin-gonic/gin"
)

//go:embed index.html
var pageText string

var page = template.Must(template.New("page").Parse(pageText))

// check [Private]: stops the demo on a setup error.
func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}

func main() {
	now := time.Now().UnixMilli()
	proj := gin.H{
		"id": "p1", "code": "demo-code", "name": "Sok Website", "client": "Ann", "summary": "New online shop",
		"stage": "build", "due": "2026-12-31", "created_at": now,
	}
	view := gin.H{
		"project": proj,
		"role":    "manager",
		"stages":  []string{"new", "planning", "design", "build", "testing", "launch", "care"},
		"tasks": []gin.H{
			{"id": "t1", "title": "Home page", "state": "done", "due": "2026-12-10"},
			{"id": "t2", "title": "Checkout flow", "state": "doing", "due": "2026-12-20"},
		},
		"approvals": []gin.H{{"id": "a1", "title": "Design draft", "text": "Approve colors?", "state": "waiting", "created_at": now}},
		"messages":  []gin.H{{"id": "m1", "name": "Dara", "text": "Build started.", "side": "team", "created_at": now}},
		"team":      []gin.H{{"user": "u1", "name": "Dara", "job": "developer"}},
		"logs":      []gin.H{},
	}

	r := gin.New()
	check(themeui.New(themeui.Config{Router: r, Pick: func(c *gin.Context) themeui.Theme {
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		return theme
	}}).Init())
	r.GET("/", func(c *gin.Context) {
		if name, set := c.GetQuery("theme"); set {
			if theme, ok := themeui.Find(name); ok {
				c.SetCookie("theme", theme.Name, 0, "/", "", false, true)
			} else {
				c.SetCookie("theme", "", -1, "/", "", false, true)
			}
			c.Redirect(http.StatusSeeOther, "/")
			return
		}
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		c.Header("Content-Type", "text/html; charset=utf-8")
		if err := page.Execute(c.Writer, gin.H{"Themes": themeui.Themes, "Theme": theme}); err != nil {
			log.Print(err)
		}
	})

	api := r.Group("/api/projects")
	api.GET("/me", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"me":       gin.H{"id": "u1", "name": "Dara", "role": "manager", "rights": []string{"projects", "customers"}},
			"roles":    []gin.H{},
			"jobs":     []string{"developer", "designer"},
			"stages":   []string{"new", "planning", "design", "build", "testing", "launch", "care"},
			"projects": []gin.H{proj},
			"tasks":    []gin.H{},
		})
	})
	api.GET("/client", func(c *gin.Context) { c.JSON(http.StatusOK, view) })
	api.GET("/customers", func(c *gin.Context) {
		c.JSON(http.StatusOK, []gin.H{{"id": "c1", "name": "Ann", "email": "ann@example.com"}})
	})
	api.GET("/:id", func(c *gin.Context) { c.JSON(http.StatusOK, view) })

	check(projectui.New(projectui.Config{Title: "Sok Studio", Home: "/"}).Mount(r, "/api/projects"))
	check(r.Run("127.0.0.1:8126"))
}
