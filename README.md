# project-ui: Pages for project-api

One page for the customer with stage, approvals, tasks and messages. The page of the team has a left menu: dashboard, projects, customers, people and roles. An account without a role sees how to contact the team and a form to apply for a job.

![Project with its customer link](screenshot.png)

## Configuration

```go
projectapi.Config{UI: projectui.New(projectui.Config{Title: "Sok Studio"})}
```

### Config

| Field | Type | Default |
| --- | --- | --- |
| `Client` | `string` | `"/client"`; the link of the client is `/client#code` |
| `Team` | `string` | `"/team"` |
| `Title` | `string` | `"Projects"` |
| `Home` | `string` | `"/"`, link of the title |
| `Contact` | `string` | `"/contact"`, for people without a role |
| `LoginURL` | `string` | `"/login"` |
| `SignedIn` | `func(c *gin.Context) bool` | none, the page asks the API; with it the server sends people without a login straight to `LoginURL` |
| `LogoutURL` | `string` | none; `"/api/logout"` shows "Sign out" |
| `Links` | `[]Link` | none; `{{Name: "Messages", URL: "/admin/messages"}}`: your pages in the left menu, for managers |
| `Theme` | `string` | `"auto"`, `"light"`, `"dark"` |
| `Scale` | `float64` | `1` |
| `CSS` | `string` | none |
| `Lang` | `string` | `"en"` |
| `Texts` | `map[string]string` | English |

## Custom

```go
projectui.Config{
	CSS:   ":root{--primary:#7a1f3d}",
	Texts: map[string]string{"Tasks": "កិច្ចការ"}, // all texts: web/page.html, web/project.js
}
// own stages in projectapi.Config{Stages}: "code_review" is shown as "code review"
```

- With `layout-ui`: `dashboard-numbers`, `dashboard-tasks`, `dashboard-projects`, `dashboard-incoming` move and change width in `/team`.

## Theme

Colors, font, gap, corners, borders and shadows come from [theme-ui](https://github.com/SORNISITH/theme-ui). Without it: the default look, light or dark.

```go
themeui.New(themeui.Config{Router: router, Theme: themeui.Nord}).Init() // all UI modules
projectui.Config{CSS: themeui.Dracula.CSS()}  // only this one
```

## API

- `projectui.New(config Config) *Module`
- `(m *Module) Mount(router gin.IRouter, api string) error`: called by `project-api`

## Endpoints

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/client#code` | project of a client; the code is not sent in the address, so it is not in the log |
| `GET` | `/team` `/team?project=id` `/team?view=projects` | dashboard, project, lists; views: `projects`, `customers`, `people`, `roles`; needs a login |
| `GET` | `/team/web/project.css` `/team/web/project.js` | style and script |

## Limits

- The pages show new data after a reload.
