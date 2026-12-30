# project-ui: Pages for project-api

**[Example](https://sornisith.github.io/example/project-ui)**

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
| `AccountURL` | `string` | none; `"/account"`: an icon in the left menu, the page of the own account opens beside the menu |
| `LogoutURL` | `string` | none; `"/api/logout"` shows "Sign out" |
| `Links` | `[]Link` | none; `{{Name: "Messages", URL: "/admin/messages"}}`: your pages in the left menu, for managers; pages of your app open beside the menu, `/team?view=/admin/messages`; they load when the mouse is over a link (only `GET`), and the old page stays until the new one is ready |
| `Counts` | `string` | none; `"/admin/counts"`: your route, answers `{"/admin/messages": "2 open"}`, a card for each of `Links` on the dashboard |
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

- With `layout-ui`: `dashboard-numbers`, `dashboard-pages`, `dashboard-tasks`, `dashboard-projects`, `dashboard-incoming` move and change width in `/team`.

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
| `GET` | `/team/web/project.css` `/team/web/project.js` | style and script; the style is in the page too, so nothing shows without it |

## Limits

- The pages show new data after a reload.
- Project, tabs, `&tab=chat` in the address: `overview` (stages, numbers, links, approvals, about), `now` (work of now, log), `tasks` (own or all, people with their numbers), `customer` (the secret link: copy, new, remove; needs `customers`), `chat` (team chat, messages with the customer). The customer does not see chat, names, numbers of people and log.
- Numbers of people: everybody sees their own, `team` sees all. New messages come every 15 seconds.
- People: click the roles of a person to choose one or more; each role shows what it is responsible for.
- "View as" in the left menu: an admin sees the panel like another role, with their own projects; nothing is saved, and it ends with the tab.
