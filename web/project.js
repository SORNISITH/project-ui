const S = JSON.parse(document.getElementById("settings").textContent), team = S.mode == "team"
const $ = (id) => document.getElementById(id)
const t = (text) => S.texts[text] || text
for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.textContent)
const make = (tag, text, name) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (name) e.className = name; return e }
const say = (message) => { const e = document.querySelector("dialog[open] .error") || $("error"); e.textContent = message ? t(message) : ""; if (message) e.scrollIntoView({ block: "center" }) }
const code = () => location.hash.slice(1)

async function api(method, path, body) {
  const headers = { "Content-Type": "application/json", Accept: "application/json" }
  if (!team) headers["X-Project-Code"] = code()
  let r
  try { r = await fetch(S.api + path, { method, headers, body: body && JSON.stringify(body) }) } catch { throw new Error("No connection, try again.") }
  if (r.status == 204) return null
  const data = await r.json().catch(() => ({}))
  if (r.status == 401) { location.href = S.login; throw new Error("Please sign in.") }
  if (!r.ok) throw Object.assign(new Error(data.error || "Something went wrong, try again."), { status: r.status })
  return data
}

// press: one click, one request; errors go to the page.
const press = (e, fn) => {
  const button = e.tagName == "FORM" ? e.querySelector(".main") : e
  e.addEventListener(e.tagName == "FORM" ? "submit" : e.tagName == "SELECT" ? "change" : "click", async (event) => {
    event.preventDefault()
    if (button.disabled) return
    button.disabled = true
    say("")
    try { await fn() } catch (error) { say(error.message) }
    button.disabled = false
  })
  return e
}

const names = { new: "New", planning: "Planning", design: "Design", build: "Build", testing: "Testing", launch: "Launch", care: "Care", todo: "To do", doing: "In work", done: "Done", waiting: "Waiting for the client", approved: "Approved", rejected: "Rejected",
  developer: "Developer", tester: "Tester (QA)", designer: "Designer", lead: "Lead", client: "Client", guest: "Client", staff: "Team", manager: "Manager" }
const about = { new: "We have your request.", planning: "We write down what the software must do, the time and the price.", design: "We draw the screens and you approve them.", build: "We write the program in small parts.", testing: "We look for mistakes and repair them.", launch: "The software goes online.", care: "We watch it, update it and help you." }
const word = (key) => t(names[key] || key.replace(/_/g, " "))
const look = { doing: "info", testing: "warn", done: "ok", waiting: "warn", approved: "ok", rejected: "bad" }
const badge = (key) => make("span", word(key), "badge " + (look[key] || ""))
const states = ["todo", "doing", "testing", "done"], order = ["doing", "testing", "todo", "done"]
const day = (text) => text ? new Date(text + "T12:00").toLocaleDateString(S.lang, { day: "numeric", month: "short", year: "numeric" }) : "—"
const time = (ms) => new Date(ms).toLocaleString(S.lang, { dateStyle: "medium", timeStyle: "short" })
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
const strip = (e, list) => e.replaceChildren(...list.map(([name, value, kind]) => { const c = make("div", null, "card"); c.append(make("div", t(name), "k"), make("div", value === "" || value == null ? "—" : value, "v " + (kind || ""))); return c }))
const cell = (name, ...inside) => { const e = make("td", null, name); e.append(...inside); return e }
const row = (...cells) => { const e = make("tr"); e.append(...cells); return e }
const due = (text, over) => cell("num" + (text && !over && text < today() ? " neg" : ""), day(text))
const outside = (text, url, name) => { const a = make("a", t(text), name); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; return a }
// put: fills a list; the line for an empty list comes after its table.
const put = (body, rows) => { body.replaceChildren(...rows); const empty = body.closest(".panel").querySelector(":scope > .empty"); if (empty) empty.hidden = rows.length > 0 }
const options = (select, list, value) => { select.replaceChildren(...list.map(([key, text]) => { const o = make("option", text); o.value = key; return o })); if (value != null) select.value = value }
const show = (id) => { for (const e of ["lost", "wait", "home", "project"]) if ($(e)) $(e).hidden = e != id; document.querySelector("main").hidden = false }

let view = null, me = null, dash = null
const here = () => team ? "/" + view.project.id : "/client"
const boss = () => view.role == "manager"

function draw() {
  const p = view.project, client = view.role == "guest", tasks = view.tasks, count = (s) => tasks.filter((k) => k.state == s).length, at = view.stages.indexOf(p.stage)
  $("name").textContent = document.title = p.name
  strip($("cards"), [["Stage", word(p.stage)], ["Finished tasks", tasks.length ? Math.round(count("done") / tasks.length * 100) + "%" : ""], ["In work", count("doing")], ["In testing", count("testing")], ["People", Object.values(view.workers).reduce((a, b) => a + b, 0)], ["Due", day(p.due)]])
  $("s_rows").replaceChildren(...view.stages.map((s, i) => {
    const name = cell("wrap", word(s)), tr = row(cell("num muted", String(i + 1)), name, cell("num", i < at ? make("span", t("Done"), "badge ok") : i == at ? make("span", t("Now"), "badge info") : "—"))
    if (about[s]) name.append(make("small", t(about[s])))
    if (i == at) { tr.className = "now"; tr.setAttribute("aria-current", "step") }
    return tr
  }))
  $("facts").replaceChildren(...[["Client", p.client], ["What it is about", p.summary], ["Started", time(p.created_at)], ["Note", p.note]].filter((r) => r[1]).flatMap(([name, value]) => [make("dt", t(name)), make("dd", value)]))
  $("links").replaceChildren(...[["Design", p.design], ["Test site", p.preview], ["Finished site", p.live], ["Code", p.repo], ["CI/CD", p.ci]].filter((l) => l[1]).map(([name, url]) => outside(name, url, "button")))
  $("links").hidden = !$("links").children.length

  put($("a_rows"), view.approvals.map((a) => {
    const e = make("div", null, "ask" + (a.state == "waiting" && client ? " open" : "")), title = make("p")
    title.append(make("b", a.title), " ", a.state == "waiting" && client ? make("span", t("We need your answer"), "badge warn") : badge(a.state))
    e.append(title)
    if (a.text) e.append(make("p", a.text))
    if (a.link) { const p = make("p"); p.append(outside("Open", a.link)); e.append(p) }
    if (a.state != "waiting") e.append(make("p", a.answered_by + ", " + time(a.answered_at) + (a.answer ? ": " + a.answer : ""), "muted"))
    else if (client) {
      const text = make("textarea"), buttons = make("p", null, "row"), yes = make("button", t("Approve"), "go"), no = make("button", t("Reject"), "stop")
      text.rows = 2; text.maxLength = 5000; text.placeholder = t("Comment. If you reject, tell us what to change."); text.setAttribute("aria-label", t("Comment"))
      const answer = async (yes) => {
        if (!yes && !text.value.trim()) { text.focus(); throw new Error("Please tell us what to change.") }
        try { await api("POST", here() + "/approvals/" + a.id, { yes, text: text.value }) } finally { await load() }
      }
      press(yes, () => answer(true)); press(no, () => answer(false))
      buttons.append(yes, no); e.append(text, buttons)
    } else if (boss()) {
      const back = make("button", t("Take back"), "link")
      press(back, async () => { try { await api("DELETE", here() + "/approvals/" + a.id) } finally { await load() } })
      e.append(back)
    }
    return e
  }))

  // The client sees how many people work, the team sees who.
  put($("workers"), client ? Object.entries(view.workers).map(([job, n]) => row(cell("", word(job)), cell("num", String(n)))) : (view.team || []).map((m) => {
    const tr = row(cell("wrap", m.name), cell("", word(m.job)))
    if (boss()) { const out = make("button", t("Take out"), "link"); press(out, async () => { await api("PUT", here() + "/team/" + encodeURIComponent(m.user), { job: "" }); await load() }); tr.append(cell("num", out)) }
    return tr
  }))
  const who = Object.fromEntries((view.team || []).map((m) => [m.user, m.name]))
  put($("tasks"), [...tasks].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state)).map((k) => {
    if (client) return row(cell("wrap", k.title), cell("", badge(k.state)), due(k.due, k.state == "done"))
    const open = make("button", k.title, "link"), state = make("select"), first = cell("wrap", open)
    open.onclick = () => taskForm(k)
    first.append(make("small", [who[k.user] || t("Nobody yet"), k.hidden ? t("hidden from the client") : ""].filter(Boolean).join(", ")))
    options(state, states.map((s) => [s, word(s)]), k.state); state.setAttribute("aria-label", t("State"))
    press(state, async () => { try { await api("PUT", here() + "/tasks/" + k.id, { state: state.value }) } finally { await load() } })
    return row(first, cell("", state), due(k.due, k.state == "done"))
  }))
  for (const e of $("tasks").querySelectorAll("td:last-child")) e.classList.add("ph-hide")
  $("says").replaceChildren(...view.messages.map((m) => {
    const e = make("div", m.side == "news" ? t("New stage:") + " " + word(m.text) : m.text, "say " + (m.internal ? "internal" : m.side))
    e.prepend(make("small", [m.name, time(m.created_at), m.internal ? t("only for the team") : ""].filter(Boolean).join(", ")))
    return e
  }))
  if (team) {
    $("tools").hidden = $("ask").hidden = $("join").hidden = !boss()
    if (boss()) $("copy").hidden = !view.project.code
    $("t_add").hidden = $("m_only").hidden = client
  }
  show("project")
}

async function load() {
  view = await api("GET", team ? "/" + new URLSearchParams(location.search).get("project") : "/client")
  if (team && boss() && !people) await loadPeople()
  draw()
}

press($("write"), async () => {
  await api("POST", here() + "/messages", { text: $("m_text").value, internal: team && $("m_internal").checked })
  $("m_text").value = ""
  await load()
})
$("error").onclick = () => say("")

let people = null
async function loadPeople() {
  people = await api("GET", "/people")
  options($("j_user"), [["", t("Choose a person")], ...people.filter((p) => p.role).map((p) => [p.id, p.name + (p.role == "guest" ? " (" + t("Client") + ")" : "")])])
}

let taskForm
if (team) startTeam()
else {
  const open = () => load().catch((error) => { if (error.status == 404) show("lost"); else say(error.message) })
  addEventListener("hashchange", open)
  open()
}

function startTeam() {
  const fields = (form) => Object.fromEntries([...form.elements].filter((e) => e.name).map((e) => [e.name, e.type == "checkbox" ? e.checked : e.value]))
  const fill = (dialog, values, title) => {
    const form = dialog.querySelector("form")
    form.reset()
    for (const e of form.elements) if (e.name && values[e.name] != null) { if (e.type == "checkbox") e.checked = values[e.name]; else e.value = values[e.name] }
    if (title) dialog.querySelector("h1").textContent = t(title)
    dialog.querySelector(".error").textContent = ""
    dialog.showModal()
  }
  const go = (id) => { history.pushState(null, "", id ? "?project=" + id : location.pathname); route() }
  const route = async () => {
    say("")
    try { if (new URLSearchParams(location.search).get("project")) await load(); else await home(); scrollTo(0, 0) } catch (error) { say(error.status == 404 ? "This project is not open for you." : error.message); if (error.status == 404) await home() }
  }
  const projectLink = (p) => { const b = make("button", p.name, "link"); b.onclick = () => go(p.id); return b }

  async function home() {
    dash = await api("GET", "/me"); me = dash.me; people = null
    document.title = t("Dashboard")
    if (!me.role) {
      $("w_name").textContent = me.name
      $("w_sent").hidden = !me.applied_at
      options($("a_job"), dash.jobs.map((j) => [j, word(j)]), me.job || dash.jobs[0])
      for (const key of ["name", "skills", "link", "about"]) $("a_" + key).value = me[key]
      show("wait")
      return
    }
    const byID = Object.fromEntries(dash.projects.map((p) => [p.id, p])), open = dash.projects.filter((p) => !p.closed), late = dash.tasks.filter((k) => k.due && k.due < today()).length, manager = me.role == "manager"
    strip($("h_cards"), [["Open projects", open.length], ...(me.role == "guest" ? [] : [["My tasks", dash.tasks.length], ["In testing", dash.tasks.filter((k) => k.state == "testing").length], ["Too late", late, late ? "neg" : ""]]), ...(manager ? [["Applications", dash.waiting]] : [])])
    $("h_mine").hidden = me.role == "guest"
    put($("h_tasks"), dash.tasks.map((k) => row(cell("wrap", k.title), cell("wrap", byID[k.project] ? projectLink(byID[k.project]) : "—"), cell("", badge(k.state)), due(k.due))))
    put($("h_projects"), dash.projects.map((p) => row(cell("wrap", projectLink(p)), cell("ph-hide", p.client || "—"), cell("", p.closed ? make("span", t("Closed"), "badge") : make("span", word(p.stage), "badge info")), due(p.due, p.closed))))
    $("h_new").hidden = me.role != "staff"
    put($("h_incoming"), dash.incoming.map((p) => row(cell("wrap", p.name), cell("wrap", p.summary || "—"), due(p.due))))
    $("add").hidden = $("h_people").hidden = !manager
    if (manager) {
      await loadPeople()
      put($("p_rows"), people.map((p) => {
        const role = make("select"), who = cell("", p.name), as = cell("", p.applied_at ? word(p.job) : "—"), skills = cell("wrap about", p.skills || "—")
        who.append(make("small", p.email))
        if (p.applied_at) as.append(make("small", time(p.applied_at)))
        if (p.about) skills.append(make("small", p.about))
        if (p.link) skills.append(outside("Open the link", p.link))
        options(role, [["", t("No access")], ["guest", word("guest")], ["staff", word("staff")], ["manager", word("manager")]], p.role); role.setAttribute("aria-label", t("Role"))
        press(role, async () => { try { await api("PUT", "/people/" + encodeURIComponent(p.id), { role: role.value }) } finally { await home() } })
        return row(who, as, skills, cell("", p.id == me.id ? word(p.role) : role))
      }))
    }
    options($("j_job"), dash.jobs.map((j) => [j, word(j)]))
    options($("d_project").querySelector("[name=stage]"), dash.stages.map((s) => [s, word(s)]))
    show("home")
  }

  taskForm = (k) => {
    const form = $("d_task")
    options(form.querySelector("[name=user]"), [["", t("Nobody yet")], ...(view.team || []).filter((m) => m.job != "client").map((m) => [m.user, m.name + ", " + word(m.job)])])
    fill(form, { text: "", user: "", hidden: false, ...k }, k.id ? "Change task" : "New task")
    form.dataset.id = k.id || ""
    $("t_delete").hidden = !k.id || !boss()
  }
  options($("d_task").querySelector("[name=state]"), states.map((s) => [s, word(s)]))
  $("t_add").onclick = () => taskForm({ state: "todo" })
  press($("d_task").querySelector("form"), async () => {
    const id = $("d_task").dataset.id
    await api(id ? "PUT" : "POST", here() + "/tasks" + (id ? "/" + id : ""), fields($("d_task").querySelector("form")))
    $("d_task").close(); await load()
  })
  press($("t_delete"), async () => { if (confirm(t("Delete this task?"))) { await api("DELETE", here() + "/tasks/" + $("d_task").dataset.id); $("d_task").close(); await load() } })

  let changing = ""
  $("add").onclick = () => { changing = ""; fill($("d_project"), {}, "New project") }
  $("edit").onclick = async () => { changing = view.project.id; options($("d_project").querySelector("[name=stage]"), view.stages.map((s) => [s, word(s)])); fill($("d_project"), view.project, "Change project") }
  press($("d_project").querySelector("form"), async () => {
    const values = fields($("d_project").querySelector("form"))
    const p = await api(changing ? "PUT" : "POST", changing ? "/" + changing : "", values)
    $("d_project").close()
    if (changing) await load(); else go(p.id)
  })
  $("ask").onclick = () => fill($("d_ask"), {})
  press($("d_ask").querySelector("form"), async () => { await api("POST", here() + "/approvals", fields($("d_ask").querySelector("form"))); $("d_ask").close(); await load() })
  press($("join"), async () => { await api("PUT", here() + "/team/" + encodeURIComponent($("j_user").value), { job: $("j_job").value }); await load() })
  const copy = async () => {
    const url = location.origin + S.client + "#" + view.project.code
    try { await navigator.clipboard.writeText(url); $("copy").textContent = t("Copied"); setTimeout(() => { $("copy").textContent = t("Copy the link for the client") }, 2000) } catch { prompt(t("Copy the link for the client"), url) }
  }
  press($("copy"), copy)
  press($("renew"), async () => { if (confirm(t("Make a new link? The old one stops working."))) { view.project.code = (await api("POST", here() + "/code")).code; $("copy").hidden = false; await copy() } })
  press($("apply"), async () => { await api("POST", "/apply", Object.fromEntries(["name", "job", "skills", "link", "about"].map((k) => [k, $("a_" + k).value]))); await home() })
  $("start").onclick = (event) => { event.preventDefault(); go("") }
  for (const b of document.querySelectorAll(".close")) b.onclick = () => b.closest("dialog").close()
  addEventListener("popstate", route)
  // The dashboard first: it fills the lists of jobs and stages.
  api("GET", "/me").then((d) => { dash = d; me = d.me; options($("j_job"), d.jobs.map((j) => [j, word(j)])); return route() }).catch((error) => say(error.message))
}
