const S = JSON.parse(document.getElementById("settings").textContent), team = S.mode == "team"
const $ = (id) => document.getElementById(id)
const t = (text) => S.texts[text] || text
for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.textContent)
const make = (tag, text, name) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (name) e.className = name; return e }
const say = (message) => { const e = [...document.querySelectorAll("dialog[open] .error")].at(-1) || $("error"); e.textContent = message ? t(message) : ""; if (message) e.scrollIntoView({ block: "center" }) }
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

const names = { new: "New", planning: "Planning", design: "Design", build: "Build", testing: "Testing", launch: "Launch", care: "Care", todo: "To do", doing: "In work", done: "Done", waiting: "Waiting for the customer", approved: "Approved", rejected: "Rejected",
  developer: "Developer", tester: "Tester (QA)", designer: "Designer", lead: "Lead", client: "Customer", guest: "Customer", staff: "Team", manager: "Admin" }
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
const show = (id) => { for (const e of ["lost", "wait", "home", "project", "projects", "customers", "people", "roles"]) if ($(e)) $(e).hidden = e != id; document.querySelector("main").hidden = false }

let view = null, me = null, dash = null
const here = () => team ? "/" + view.project.id : "/client"
const may = (right) => me?.role == "manager" || !!me?.rights?.includes(right)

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
  $("facts").replaceChildren(...[["Customer", p.client], ["What it is about", p.summary], ["Started", time(p.created_at)], ["Note", p.note]].filter((r) => r[1]).flatMap(([name, value]) => [make("dt", t(name)), make("dd", value)]))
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
    } else if (may("approvals")) {
      const back = make("button", t("Take back"), "link")
      press(back, async () => { try { await api("DELETE", here() + "/approvals/" + a.id) } finally { await load() } })
      e.append(back)
    }
    return e
  }))

  // The client sees how many people work, the team sees who.
  put($("workers"), client ? Object.entries(view.workers).map(([job, n]) => row(cell("", word(job)), cell("num", String(n)))) : (view.team || []).map((m) => {
    const tr = row(cell("wrap", m.name), cell("", word(m.job)))
    if (may("team")) { const out = make("button", t("Take out"), "link"); press(out, async () => { await api("PUT", here() + "/team/" + encodeURIComponent(m.user), { job: "" }); await load() }); tr.append(cell("num", out)) }
    return tr
  }))
  const who = Object.fromEntries((view.team || []).map((m) => [m.user, m.name]))
  put($("tasks"), [...tasks].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state)).map((k) => {
    if (client) return row(cell("wrap", k.title), cell("", badge(k.state)), due(k.due, k.state == "done"))
    const open = make("button", k.title, "link"), state = make("select"), first = cell("wrap", open)
    open.onclick = () => taskForm(k)
    first.append(make("small", [who[k.user] || t("Nobody yet"), k.hidden ? t("hidden from the customer") : ""].filter(Boolean).join(", ")))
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
    $("ask").hidden = client || !may("approvals")
    $("join").hidden = client || !may("team")
    $("edit").hidden = !may("projects")
    $("delete").hidden = me.role != "manager" || !p.closed
    $("link").hidden = !may("customers")
    $("copy").hidden = !p.code
    $("stop").hidden = !linked(p)
    $("l_state").replaceChildren(linkState(p))
    $("t_add").hidden = $("m_only").hidden = client
  }
  show("project")
}

// linked: the link of the customer opens the project now.
const linked = (p) => !p.link_off && (!p.link_until || p.link_until > Date.now())
const linkState = (p) => p.link_off ? make("span", t("No link"), "badge") : !p.link_until ? make("span", t("Works, no end"), "badge ok") : make("span", t(linked(p) ? "Works until" : "Ended on") + " " + time(p.link_until), "badge " + (linked(p) ? "ok" : "bad"))

async function load() {
  view = await api("GET", team ? "/" + new URLSearchParams(location.search).get("project") : "/client")
  if (team && may("team") && !people) await loadPeople()
  draw()
}

press($("write"), async () => {
  await api("POST", here() + "/messages", { text: $("m_text").value, internal: team && $("m_internal").checked })
  $("m_text").value = ""
  await load()
})
$("error").onclick = () => say("")

let people = null
const roleName = (id) => dash?.roles.find((r) => r.id == id)?.name || word(id)
async function loadPeople() {
  people = await api("GET", "/people")
  options($("j_user"), [["", t("Choose a person")], ...people.filter((p) => p.role).map((p) => [p.id, p.name + (" (" + roleName(p.role) + ")")])])
}

let taskForm
if (team) startTeam()
else {
  const open = () => load().catch((error) => { if (error.status == 404 || error.status == 410) show("lost"); else say(error.message) })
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
  const go = (query) => { history.pushState(null, "", location.pathname + (query ? "?" + query : "")); $("nav").parentElement.classList.remove("open"); $("menu").setAttribute("aria-expanded", "false"); return route() }
  const route = async () => {
    say("")
    const query = new URLSearchParams(location.search), at = query.get("project") ? "projects" : query.get("view") || "home"
    for (const a of document.querySelectorAll("[data-view]")) if (a.dataset.view == at) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current")
    try {
      await start()
      if (!me.role) apply()
      else if (query.get("project")) await load()
      else await (views[at] || home)()
      scrollTo(0, 0)
    } catch (error) { say(error.status == 404 ? "This project is not open for you." : error.message); if (error.status == 404 || error.status == 403) home() }
  }
  const projectLink = (p) => { const a = make("a", p.name); a.href = "?project=" + p.id; a.onclick = (event) => { if (event.button || event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); go("project=" + p.id) }; return a }
  const stage = (p) => p.closed ? make("span", t("Closed"), "badge") : make("span", word(p.stage), "badge info")

  // start: who is here, and what the menu shows.
  async function start() {
    dash = await api("GET", "/me"); me = dash.me; people = null
    const manager = me.role == "manager"
    $("who").textContent = me.name + (me.role ? ", " + roleName(me.role) : "")
    $("nav").hidden = !me.role
    for (const e of document.querySelectorAll("[data-boss]")) e.hidden = !manager
    document.querySelector("[data-view=customers]").hidden = !may("customers")
    for (const e of document.querySelectorAll("[data-add]")) e.hidden = !may("projects")
    $("n_people").hidden = !dash.waiting; $("n_people").textContent = dash.waiting
    options($("j_job"), dash.jobs.map((j) => [j, word(j)]))
    options($("d_project").querySelector("[name=stage]"), dash.stages.map((s) => [s, word(s)]))
  }

  function apply() {
    document.title = t("Dashboard")
    $("w_name").textContent = me.name
    $("w_sent").hidden = !me.applied_at
    options($("a_job"), dash.jobs.map((j) => [j, word(j)]), me.job || dash.jobs[0])
    for (const key of ["name", "skills", "link", "about"]) $("a_" + key).value = me[key]
    show("wait")
  }

  function home() {
    document.title = t("Dashboard")
    const byID = Object.fromEntries(dash.projects.map((p) => [p.id, p])), open = dash.projects.filter((p) => !p.closed), late = dash.tasks.filter((k) => k.due && k.due < today()).length
    strip($("h_cards"), [["Open projects", open.length], ...(me.role == "guest" ? [] : [["My tasks", dash.tasks.length], ["In testing", dash.tasks.filter((k) => k.state == "testing").length], ["Too late", late, late ? "neg" : ""]]), ...(me.role == "manager" ? [["Applications", dash.waiting]] : [])])
    $("h_mine").hidden = me.role == "guest"
    put($("h_tasks"), dash.tasks.map((k) => row(cell("wrap", k.title), cell("wrap", byID[k.project] ? projectLink(byID[k.project]) : "—"), cell("", badge(k.state)), due(k.due))))
    put($("h_projects"), open.map((p) => row(cell("wrap", projectLink(p)), cell("ph-hide", p.client || "—"), cell("", stage(p)), due(p.due))))
    $("h_new").hidden = me.role == "guest" || may("all")
    put($("h_incoming"), dash.incoming.map((p) => row(cell("wrap", p.name), cell("wrap", p.summary || "—"), due(p.due))))
    show("home")
  }

  let tab = "open"
  function projects() {
    document.title = t("Projects")
    const text = $("find").value.trim().toLowerCase(), found = dash.projects.filter((p) => (p.name + " " + p.client).toLowerCase().includes(text)), lists = { open: found.filter((p) => !p.closed), closed: found.filter((p) => p.closed), all: found }
    for (const b of $("tabs").children) { b.className = b.dataset.tab == tab ? "on" : ""; b.setAttribute("aria-pressed", b.dataset.tab == tab); b.querySelector("i").textContent = lists[b.dataset.tab].length }
    const links = may("customers")
    $("p_link").hidden = !links
    put($("all_projects"), lists[tab].map((p) => { const last = cell("ph-hide", linkState(p)); last.hidden = !links; return row(cell("wrap", projectLink(p)), cell("ph-hide", p.client || "—"), cell("", stage(p)), last, due(p.due, p.closed)) }))
    show("projects")
  }
  $("find").placeholder = t("Search")
  $("find").oninput = projects
  for (const b of $("tabs").children) b.onclick = () => { tab = b.dataset.tab; projects() }

  let customers = []
  async function customerList() {
    document.title = t("Customers")
    customers = await api("GET", "/customers")
    put($("c_rows"), customers.map((c) => {
      const open = make("button", c.name, "link"), name = cell("wrap", open), last = cell("num")
      open.onclick = () => customerForm(c)
      if (c.company) name.append(make("small", c.company))
      if (may("projects")) { const add = make("button", t("New project"), "link"); add.onclick = () => projectForm({ customer: c.id }); last.append(add) }
      return row(name, cell("", c.email || "—"), cell("ph-hide", c.phone || "—"), cell("num", String(c.open)), cell("num ph-hide", String(c.projects)), last)
    }))
    show("customers")
  }

  async function peopleList() {
    document.title = t("People")
    await loadPeople()
    const list = [["", t("No access")], ...(dash.guests ? [["guest", word("guest")]] : []), ["staff", t("Team, no more rights")], ...dash.roles.map((r) => [r.id, r.name]), ["manager", word("manager")]]
    put($("p_rows"), people.map((p) => {
      const role = make("select"), who = cell("", p.name), as = cell("", p.applied_at ? word(p.job) : "—"), skills = cell("wrap about", p.skills || "—")
      who.append(make("small", p.email))
      if (p.applied_at) as.append(make("small", time(p.applied_at)))
      if (p.about) skills.append(make("small", p.about))
      if (p.link) skills.append(outside("Open the link", p.link))
      options(role, list, p.role); role.setAttribute("aria-label", t("Role"))
      press(role, async () => { try { await api("PUT", "/people/" + encodeURIComponent(p.id), { role: role.value }) } finally { await route() } })
      return row(who, as, skills, cell("", p.id == me.id ? roleName(p.role) : role))
    }))
    show("people")
  }

  const rights = { all: "See all projects", projects: "Make and change projects", team: "Put people into projects", customers: "Customers and their links", approvals: "Ask for approval", tasks: "Delete tasks" }
  function roleList() {
    document.title = t("Roles")
    $("r_head").replaceChildren(make("th", t("Role")), ...Object.values(rights).map((text) => make("th", t(text))))
    const line = (name, has) => row(cell("wrap", name), ...Object.keys(rights).map((key) => cell(has(key) ? "yes" : "muted", has(key) ? t("yes") : "—")))
    put($("r_rows"), [line(word("manager"), () => true), ...dash.roles.map((r) => { const open = make("button", r.name, "link"); open.onclick = () => roleForm(r); return line(open, (key) => r.rights.includes(key)) }), line(word("staff"), () => false)])
    show("roles")
  }
  const views = { home, projects, customers: customerList, people: peopleList, roles: roleList }

  taskForm = (k) => {
    const form = $("d_task")
    options(form.querySelector("[name=user]"), [["", t("Nobody yet")], ...(view.team || []).filter((m) => m.job != "client").map((m) => [m.user, m.name + ", " + word(m.job)])])
    fill(form, { text: "", user: "", hidden: false, ...k }, k.id ? "Change task" : "New task")
    form.dataset.id = k.id || ""
    $("t_delete").hidden = !k.id || !may("tasks")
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
  const projectForm = async (p) => {
    changing = p.id || ""
    customers = await api("GET", "/customers")
    customerOptions(p.customer || "", p.client)
    $("c_quick").hidden = !may("customers")
    fill($("d_project"), p, changing ? "Change project" : "New project")
    $("d_project").querySelector("[name=customer]").value = p.customer || ""
  }
  const customerOptions = (value, old) => options($("d_project").querySelector("[name=customer]"), [["", old && !value ? old + " (" + t("not in the list") + ")" : t("No customer")], ...customers.map((c) => [c.id, c.name + (c.company ? ", " + c.company : "")])], value)
  for (const b of document.querySelectorAll("[data-add]")) press(b, () => projectForm({}))
  press($("edit"), () => projectForm(view.project))
  press($("d_project").querySelector("form"), async () => {
    const values = fields($("d_project").querySelector("form"))
    const before = changing && view.project.customer
    if (before && before != values.customer && !confirm(t("Another customer: the link from before stops working. Go on?"))) return
    const p = await api(changing ? "PUT" : "POST", changing ? "/" + changing : "", values)
    $("d_project").close()
    if (changing) await load(); else await go("project=" + p.id)
  })
  press($("delete"), async () => { if (confirm(t("Delete this project with its tasks, approvals and messages? It cannot come back."))) { await api("DELETE", here()); await go("view=projects") } })

  const customerForm = (c) => { fill($("d_customer"), { ...c }, c.id ? "Change customer" : "New customer"); $("d_customer").dataset.id = c.id || ""; $("c_delete").hidden = !c.id }
  $("c_add").onclick = $("c_quick").onclick = () => customerForm({})
  press($("d_customer").querySelector("form"), async () => {
    const id = $("d_customer").dataset.id, c = await api(id ? "PUT" : "POST", "/customers" + (id ? "/" + id : ""), fields($("d_customer").querySelector("form")))
    $("d_customer").close()
    if ($("d_project").open) { customers = await api("GET", "/customers"); customerOptions(c.id) } else await customerList()
  })
  press($("c_delete"), async () => { if (confirm(t("Remove this customer? Closed projects keep the name, their links stop working."))) { await api("DELETE", "/customers/" + $("d_customer").dataset.id); $("d_customer").close(); await customerList() } })

  for (const [key, text] of Object.entries(rights)) { const label = make("label", null, "check"), box = make("input"); box.type = "checkbox"; box.name = key; label.append(box, make("span", t(text))); $("r_rights").append(label) }
  const roleForm = (r) => { fill($("d_role"), { name: r.name, ...Object.fromEntries((r.rights || []).map((key) => [key, true])) }, r.id ? "Change role" : "New role"); $("d_role").dataset.id = r.id || ""; $("r_delete").hidden = !r.id }
  $("r_add").onclick = () => roleForm({})
  press($("d_role").querySelector("form"), async () => {
    const id = $("d_role").dataset.id, values = fields($("d_role").querySelector("form"))
    await api(id ? "PUT" : "POST", "/roles" + (id ? "/" + id : ""), { name: values.name, rights: Object.keys(rights).filter((key) => values[key]) })
    $("d_role").close(); await route()
  })
  press($("r_delete"), async () => { if (confirm(t("Delete this role?"))) { await api("DELETE", "/roles/" + $("d_role").dataset.id); $("d_role").close(); await route() } })

  $("ask").onclick = () => fill($("d_ask"), {})
  press($("d_ask").querySelector("form"), async () => { await api("POST", here() + "/approvals", fields($("d_ask").querySelector("form"))); $("d_ask").close(); await load() })
  press($("join"), async () => { await api("PUT", here() + "/team/" + encodeURIComponent($("j_user").value), { job: $("j_job").value }); await load() })
  const copy = async () => {
    const url = location.origin + S.client + "#" + view.project.code
    try { await navigator.clipboard.writeText(url); $("copy").textContent = t("Copied"); setTimeout(() => { $("copy").textContent = t("Copy the link") }, 2000) } catch { prompt(t("Copy the link"), url) }
  }
  press($("copy"), copy)
  options($("l_days"), [["7", t("7 days")], ["30", t("30 days")], ["90", t("90 days")], ["0", t("without an end")]], "30")
  press($("renew"), async () => { if (!linked(view.project) || confirm(t("Make a new link? The old one stops working."))) { await api("POST", here() + "/code", { days: +$("l_days").value }); await load(); if (view.project.code) await copy() } })
  press($("stop"), async () => { if (confirm(t("Remove the link? The customer cannot open the project any more."))) { await api("DELETE", here() + "/code"); await load() } })
  press($("apply"), async () => { await api("POST", "/apply", Object.fromEntries(["name", "job", "skills", "link", "about"].map((k) => [k, $("a_" + k).value]))); await route() })
  for (const a of document.querySelectorAll("[data-view]")) a.onclick = (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); go(a.dataset.view == "home" ? "" : "view=" + a.dataset.view) }
  $("menu").onclick = () => $("menu").setAttribute("aria-expanded", $("nav").parentElement.classList.toggle("open"))
  for (const b of document.querySelectorAll(".close")) b.onclick = () => b.closest("dialog").close()
  addEventListener("popstate", route)
  route()
}
