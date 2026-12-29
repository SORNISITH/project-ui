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
  else if (sessionStorage.viewAs) headers["X-View-As"] = sessionStorage.viewAs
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
  developer: "Developer", tester: "Tester (QA)", designer: "Designer", lead: "Lead", devops: "DevOps", security: "Security", client: "Customer", guest: "Customer", staff: "Team", manager: "Admin" }
const about = { new: "We have your request.", planning: "We write down what the software must do, the time and the price.", design: "We draw the screens and you approve them.", build: "We write the program in small parts.", testing: "We look for mistakes and repair them.", launch: "The software goes online.", care: "We watch it, update it and help you." }
const word = (key) => t(names[key] || key.replace(/_/g, " "))
const look = { doing: "info", testing: "warn", done: "ok", waiting: "warn", approved: "ok", rejected: "bad" }
const badge = (key) => make("span", word(key), "badge " + (look[key] || ""))
const states = ["todo", "doing", "testing", "done"], order = ["doing", "testing", "todo", "done"]
const day = (text) => text ? new Date(text + "T12:00").toLocaleDateString(S.lang, { day: "numeric", month: "short", year: "numeric" }) : "—"
const time = (ms) => new Date(ms).toLocaleString(S.lang, { dateStyle: "medium", timeStyle: "short" })
const localDay = (ms) => { const d = new Date(ms); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
const today = () => localDay(Date.now())
const strip = (e, list) => e.replaceChildren(...list.map(([name, value, kind]) => { const c = make("div", null, "card"); c.append(make("div", t(name), "k"), make("div", value === "" || value == null ? "—" : value, "v " + (kind || ""))); return c }))
const cell = (name, ...inside) => { const e = make("td", null, name); e.append(...inside); return e }
const row = (...cells) => { const e = make("tr"); e.append(...cells); return e }
const due = (text, over) => cell("num" + (text && !over && text < today() ? " neg" : ""), day(text))
const outside = (text, url, name) => { const a = make("a", t(text), name); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; return a }
// put: fills a list; the line for an empty list comes after its table.
const put = (body, rows) => { body.replaceChildren(...rows); const empty = body.closest(".panel").querySelector(":scope > .empty"); if (empty) empty.hidden = rows.length > 0 }
const options = (select, list, value) => { select.replaceChildren(...list.map(([key, text]) => { const o = make("option", text); o.value = key; return o })); if (value != null) select.value = value }
const show = (id) => { for (const e of ["lost", "wait", "home", "project", "projects", "customers", "people", "roles", "page"]) if ($(e)) $(e).hidden = e != id; document.querySelector("main").hidden = false }

let view = null, me = null, dash = null
const here = () => team ? "/" + view.project.id : "/client"
const may = (right) => me?.role == "manager" || !!me?.rights?.includes(right)

let taskTab = "", unread = false
// parts: the tabs of a project; the address keeps the open one.
function parts() {
  const names = [...$("parts").children].filter((b) => !b.hidden).map((b) => b.dataset.part), wanted = new URLSearchParams(location.search).get("tab"), at = names.includes(wanted) ? wanted : names[0]
  if (at == "chat") unread = false
  const tasks = view.tasks, asked = view.approvals.filter((a) => a.state == "waiting").length
  const numbers = { overview: asked || "", now: tasks.filter((k) => k.state == "doing" || k.state == "testing").length || "", tasks: tasks.length || "", customer: "", chat: unread ? t("new") : "" }
  for (const b of $("parts").children) {
    const name = b.dataset.part, on = name == at, number = b.querySelector("i"), opens = on && $("part_" + name).hidden
    b.className = on ? "on" : ""; b.setAttribute("aria-pressed", on); $("part_" + name).hidden = !on
    number.textContent = numbers[name]; number.hidden = numbers[name] === ""
    if (name == "overview") number.title = t("Waiting for the customer")
    if (opens && name == "chat") for (const box of document.querySelectorAll("#part_chat .says")) box.scrollTop = box.scrollHeight
    b.onclick = () => { const to = new URL(location.href); to.searchParams.set("tab", name); history.replaceState(history.state, "", to); parts() }
  }
}
const did = { task_added: "added the task", task_state: "moved the task", task_changed: "changed the task", task_deleted: "deleted the task", stage: "set the stage", project_changed: "changed the project", closed: "closed the project", opened: "opened the project again", approval_asked: "asked for approval of", approved: "approved", rejected: "rejected", person_in: "added to the team", person_out: "took out of the team", link_new: "made a new link for the customer", link_removed: "removed the link of the customer" }
// talk: the chat of the team and the messages with the customer, the newest at the bottom.
function talk() {
  for (const [id, list] of [["c_says", view.messages.filter((m) => m.internal)], ["says", view.messages.filter((m) => !m.internal)]]) {
    const box = $(id)
    if (!box) continue
    const low = !box.children.length || box.scrollHeight - box.scrollTop - box.clientHeight < 60
    put(box, list.toReversed().map((m) => {
      const e = make("div", m.side == "news" ? t("New stage:") + " " + word(m.text) : m.text, "say" + (m.side == "client" ? " client" : ""))
      e.prepend(make("small", [m.name, time(m.created_at)].filter(Boolean).join(", ")))
      return e
    }))
    if (low) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight })
  }
}
// shortcut: asks every 15 seconds while the page is open, use live-api for big teams.
setInterval(async () => {
  if (document.hidden || !view || $("project").hidden) return
  const now = view, next = await api("GET", here()).catch(() => null)
  if (next && view == now && next.messages[0]?.id != view.messages[0]?.id) { view.messages = next.messages; unread = true; talk(); parts() }
}, 15000)

function draw() {
  const p = view.project, client = view.role == "guest", tasks = view.tasks, count = (s) => tasks.filter((k) => k.state == s).length, at = view.stages.indexOf(p.stage)
  $("name").textContent = document.title = p.name
  const late = tasks.filter((k) => k.state != "done" && k.due && k.due < today()).length, ready = tasks.length ? Math.round(count("done") / tasks.length * 100) : 0
  $("steps").replaceChildren(...view.stages.map((s, i) => {
    const e = make("li", null, i < at ? "past" : i == at ? "now" : "")
    e.append(make("b", i < at ? "✓" : String(i + 1)), make("span", word(s)))
    if (i == at) e.setAttribute("aria-current", "step")
    return e
  }))
  $("stepnow").textContent = word(p.stage) + (about[p.stage] ? ": " + t(about[p.stage]) : "")
  strip($("cards"), [["Project done", tasks.length ? ready + "%" : ""], ["To do", count("todo")], ["In work", count("doing")], ["In testing", count("testing")], ["Finished", count("done")], ["Too late", late, late ? "neg" : ""], ["Due", day(p.due)]])
  $("bar").value = ready
  $("facts").replaceChildren(...[["Customer", p.client], ["What it is about", p.summary], ["Started", time(p.created_at)], ["Note", p.note]].filter((r) => r[1]).flatMap(([name, value]) => [make("dt", t(name)), make("dd", value)]))
  put($("links"), [["Design", p.design], ["Test site", p.preview], ["Finished site", p.live], ["Code", p.repo], ["CI/CD", p.ci]].filter((l) => l[1]).map(([name, url]) => outside(name, url, "button")))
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

  const who = Object.fromEntries((view.team || []).map((m) => [m.user, m.name]))
  put($("now"), tasks.filter((k) => k.state == "doing" || k.state == "testing").map((k) => {
    const e = make("div", null, "ask")
    e.append(make("b", k.title), " ", badge(k.state))
    if (!client) e.append(make("small", who[k.user] || t("Nobody yet")))
    return e
  }))

  // The client sees how many people work, the team sees who. Everybody sees their own numbers, who may put people into projects sees all.
  $("w_head").replaceChildren(...(client ? [] : [row(...["Name", "Job", "Open tasks", "Finished", "In time", "Days for a task", ...(may("team") ? [""] : [])].map((name, i) => make("th", t(name), i > 1 ? "num" : "")))]))
  put($("workers"), client ? Object.entries(view.workers).map(([job, n]) => row(cell("", word(job)), cell("num", String(n)))) : (view.team || []).map((m) => {
    const all = tasks.filter((k) => k.user == m.user), done = all.filter((k) => k.state == "done"), timed = done.filter((k) => k.done_at), dated = timed.filter((k) => k.due)
    const numbers = m.user == me.id || may("team") ? [all.length - done.length, done.length, dated.length ? Math.round(dated.filter((k) => localDay(k.done_at) <= k.due).length / dated.length * 100) + "%" : "—", timed.length ? (timed.reduce((sum, k) => sum + k.done_at - k.created_at, 0) / timed.length / 864e5).toFixed(1) : "—"] : ["—", "—", "—", "—"]
    const tr = row(cell("wrap", m.name), cell("", word(m.job)), ...numbers.map((n) => cell("num", String(n))))
    if (may("team")) { const out = make("button", t("Take out"), "link"); press(out, async () => { await api("PUT", here() + "/team/" + encodeURIComponent(m.user), { job: "" }); await load() }); tr.append(cell("num", out)) }
    return tr
  }))
  const mine = team && !client ? tasks.filter((k) => k.user == me.id) : []
  if (team) {
    taskTab ||= mine.length ? "mine" : "all"
    $("k_tabs").hidden = client
    for (const b of $("k_tabs").children) { const on = b.dataset.tab == taskTab; b.className = on ? "on" : ""; b.setAttribute("aria-pressed", on); b.querySelector("i").textContent = (b.dataset.tab == "mine" ? mine : tasks).length; b.onclick = () => { taskTab = b.dataset.tab; draw() } }
  }
  put($("tasks"), [...(team && !client && taskTab == "mine" ? mine : tasks)].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state)).map((k) => {
    if (client) return row(cell("wrap", k.title), cell("", badge(k.state)), due(k.due, k.state == "done"))
    const open = make("button", k.title, "link"), state = make("select"), first = cell("wrap", open)
    open.onclick = () => taskForm(k)
    first.append(make("small", [who[k.user] || t("Nobody yet"), k.hidden ? t("hidden from the customer") : ""].filter(Boolean).join(", ")))
    options(state, states.map((s) => [s, word(s)]), k.state); state.setAttribute("aria-label", t("State"))
    press(state, async () => { try { await api("PUT", here() + "/tasks/" + k.id, { state: state.value }) } finally { await load() } })
    return row(first, cell("", state), due(k.due, k.state == "done"))
  }))
  for (const e of $("tasks").querySelectorAll("td:last-child")) e.classList.add("ph-hide")
  talk()
  if (team) {
    $("ask").hidden = client || !may("approvals")
    $("join").hidden = client || !may("team")
    $("edit").hidden = !may("projects")
    $("delete").hidden = me.role != "manager" || !p.closed
    $("c_tab").hidden = !may("customers")
    $("copy").hidden = !p.code
    $("stop").hidden = !linked(p)
    $("l_state").replaceChildren(linkState(p))
    $("t_add").hidden = $("chat").hidden = $("logs").hidden = client
    put($("log"), (view.log || []).map((l) => {
      const e = make("li"), value = l.value && word(l.value)
      e.append(make("small", time(l.created_at)), make("b", l.name), " " + t(did[l.kind] || l.kind), l.text ? " “" + l.text + "”" : "", value ? ": " + value : "")
      return e
    }))
  }
  show("project")
  parts()
}

// linked: the link of the customer opens the project now.
const linked = (p) => !p.link_off && (!p.link_until || p.link_until > Date.now())
const linkState = (p) => p.link_off ? make("span", t("No link"), "badge") : !p.link_until ? make("span", t("Works, no end"), "badge ok") : make("span", t(linked(p) ? "Works until" : "Ended on") + " " + time(p.link_until), "badge " + (linked(p) ? "ok" : "bad"))

async function load() {
  view = await api("GET", team ? "/" + new URLSearchParams(location.search).get("project") : "/client")
  if (team && may("team") && !people) await loadPeople()
  draw()
}

for (const [form, text, internal] of [["write", "m_text", false], ["c_write", "c_text", true]]) if ($(form)) {
  press($(form), async () => {
    await api("POST", here() + "/messages", { text: $(text).value, internal })
    $(text).value = ""
    await load()
  })
  $(text).onkeydown = (event) => { if (event.key == "Enter" && !event.shiftKey && !event.isComposing && matchMedia("(pointer:fine)").matches) { event.preventDefault(); $(form).requestSubmit() } }
}
$("error").onclick = () => say("")

let people = null
const roleName = (id) => dash?.roles.find((r) => r.id == id)?.name || word(id)
const roleNames = (p) => p.roles.map(roleName).join(", ")
async function loadPeople() {
  people = await api("GET", "/people")
  options($("j_user"), [["", t("Choose a person")], ...people.filter((p) => p.role).map((p) => [p.id, p.name + (" (" + roleNames(p) + ")")])])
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
  // pages: the pages of Config.Links that open here, beside the menu; other sites stay links.
  const pages = [...$("nav").querySelectorAll("a:not([data-view])")].filter((a) => a.origin == location.origin).map((a) => a.dataset.view = a.pathname)
  // own: the page of the own account, for every role; not while looking as another role, it would save.
  const own = document.querySelector(".own")
  if (own?.origin == location.origin) own.dataset.view = own.pathname
  const inside = (path) => me?.role == "manager" && pages.some((p) => path == p || path.startsWith(p + "/")) || !!me?.role && !sessionStorage.viewAs && path == own?.dataset.view
  let frame = $("page"), spare = $("spare"), wanted = "", turn = 0
  // ahead: loads a page in the hidden frame, once: at the mouse and again at the click is one load.
  const ahead = (at) => {
    if (spare.at != at || Date.now() - spare.time > 10000) {
      Object.assign(spare, { at, time: Date.now(), ready: new Promise((done) => spare.done = done) })
      spare.contentWindow.location.replace(at)
    }
    return spare.ready
  }
  const warm = (at) => { if (spare && !wanted && at[0] == "/" && inside(at.split("?")[0]) && !navigator.connection?.saveData) ahead(at) }
  // framed: the old page stays until the new one is ready, then they change places.
  const framed = async (at, back, mine) => {
    const url = new URL(at, location.origin), path = url.pathname + url.search
    if (!frame || url.origin != location.origin || !inside(url.pathname)) return home()
    const now = frame.contentWindow.location
    if (!back || now.pathname + now.search != path) {
      wanted = path
      await ahead(path)
      if (mine != turn) return
      const focus = document.activeElement == frame;
      [frame, spare] = [spare, frame]
      frame.id = "page"; spare.id = "spare"; spare.hidden = true; spare.at = ""
      if (focus) frame.focus()
    }
    const from = [...document.querySelectorAll("[data-view]")].find((a) => (url.pathname + "/").startsWith(a.dataset.view + "/"))
    frame.title = document.title = from.title || from.textContent
    show("page")
    place()
  }
  // place: the address of the page in the frame, also after a form.
  const place = () => {
    const to = frame.contentWindow.location
    if (inside(to.pathname)) history.replaceState(null, "", "?view=" + encodeURIComponent(to.pathname + to.search)); else location.href = to.href
  }
  for (const f of frame ? [frame, spare] : []) f.onload = () => {
    f.style.visibility = ""
    const page = f.contentDocument
    if (page?.URL == "about:blank") return
    if (page) {
      // every page has the place and the size of the dashboard, and is shown when it has them
      f.contentWindow.addEventListener("pagehide", () => { if (f == frame) { f.style.visibility = "hidden"; if (!wanted) spare.at = "" } })
      page.head.append(make("style", ":root{zoom:" + (getComputedStyle(document.documentElement).getPropertyValue("--scale") || 1) + "}body{background:var(--nz-bg,#f2f2f2)}body,body>*{min-height:0!important}body>:is(header,main,perm-manager){max-width:none;margin-inline:0;padding-inline:0}body>:is(header,perm-manager):first-of-type{padding-top:0}"))
      const linkOf = (event) => { const a = event.target.closest?.("a[href]"); return a && !a.target && !a.download && a.origin == location.origin && !a.getAttribute("href").startsWith("#") && inside(a.pathname) ? a.pathname + a.search : "" }
      page.addEventListener("pointerover", (event) => { const at = linkOf(event); if (at) warm(at) })
      page.addEventListener("click", (event) => {
        // the home link of a page, for example "Back", goes to the dashboard
        const at = linkOf(event) || (event.target.closest?.("a[href]")?.getAttribute("href") == "/" ? "home" : "")
        if (!at || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        go(at == "home" ? "" : "view=" + encodeURIComponent(at))
      })
    }
    if (f == spare) f.done?.(); else if (!f.hidden) place()
  }
  const route = async (back) => {
    say("")
    const mine = ++turn, slow = setTimeout(() => document.body.classList.add("busy"), 150)
    wanted = ""
    const query = new URLSearchParams(location.search), at = query.get("project") ? "projects" : query.get("view") || "home"
    for (const a of document.querySelectorAll("[data-view]")) if (a.dataset.view == at || at.startsWith(a.dataset.view + "/") || at.startsWith(a.dataset.view + "?")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current")
    try {
      // a page in the frame does not wait for the numbers of the menu
      if (at[0] == "/" && me?.role == "manager") start().catch(() => {}); else await start()
      if (mine != turn) return
      if (!me.role) apply()
      else if (query.get("project")) await load()
      else if (at[0] == "/") await framed(at, back, mine)
      else await (views[at] || home)()
      scrollTo(0, 0)
    } catch (error) { say(error.status == 404 ? "This project is not open for you." : error.message); if (error.status == 404 || error.status == 403) home() }
    finally { clearTimeout(slow); if (mine == turn) { wanted = ""; document.body.classList.remove("busy") } }
  }
  const projectLink = (p) => { const a = make("a", p.name); a.href = "?project=" + p.id; a.onclick = (event) => { if (event.button || event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); go("project=" + p.id) }; return a }
  const stage = (p) => p.closed ? make("span", t("Closed"), "badge") : make("span", word(p.stage), "badge info")

  // start: who is here, and what the menu shows.
  async function start() {
    dash = await api("GET", "/me"); me = dash.me; people = null
    const manager = me.role == "manager", as = sessionStorage.viewAs
    if (as && me.role != as) delete sessionStorage.viewAs
    if (own) own.hidden = !manager && !!as
    $("as_box").hidden = !manager && me.role != as
    options($("as"), [["", roleName("manager")], ...dash.roles.map((r) => [r.id, r.name]), ["staff", roleName("staff")]], manager ? "" : me.role)
    $("as_note").hidden = manager || me.role != as
    $("as_name").textContent = roleName(me.role)
    $("who").textContent = me.name + (me.role ? ", " + roleNames(me) : "")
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

  // counts: a card for each page of Config.Links; the numbers come later, nothing moves.
  async function counts() {
    const box = $("h_pages")
    if (box.hidden) box.replaceChildren(...[...$("nav").querySelectorAll("a[data-view]")].filter((a) => pages.includes(a.dataset.view)).map((a) => {
      const c = make("a", null, "card")
      c.href = a.href
      c.onclick = a.onclick
      c.onpointerenter = a.onpointerenter
      c.append(make("div", a.textContent.trim(), "k"), make("div", "—", "v"))
      c.dataset.count = a.dataset.view
      return c
    }))
    box.hidden = false
    const answer = await fetch(S.counts).catch(() => null), all = answer?.ok ? await answer.json().catch(() => null) : null
    if (all) for (const c of box.children) c.lastChild.textContent = all[c.dataset.count] ?? "—"
  }
  function home() {
    document.title = t("Dashboard")
    const byID = Object.fromEntries(dash.projects.map((p) => [p.id, p])), open = dash.projects.filter((p) => !p.closed), late = dash.tasks.filter((k) => k.due && k.due < today()).length
    strip($("h_cards"), [["Open projects", open.length], ...(me.role == "guest" ? [] : [["My tasks", dash.tasks.length], ["In testing", dash.tasks.filter((k) => k.state == "testing").length], ["Too late", late, late ? "neg" : ""]]), ...(me.role == "manager" ? [["Applications", dash.waiting]] : [])])
    if (S.counts && me.role == "manager") counts()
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

  const duties = { manager: "Decides everything: people, roles, website and settings.", staff: "Works on the tasks of their own projects, no more rights." }
  const tick = (name, text, small) => { const label = make("label", null, "check"), box = make("input"), what = make("span", t(text)); box.type = "checkbox"; box.name = name; if (small) what.append(make("small", t(small))); label.append(box, what); return label }
  async function peopleList() {
    document.title = t("People")
    await loadPeople()
    const list = [["manager", word("manager"), duties.manager], ...dash.roles.map((r) => [r.id, r.name, r.duty]), ["staff", word("staff"), duties.staff], ...(dash.guests ? [["guest", word("guest")]] : [])]
    put($("p_rows"), people.map((p) => {
      const role = make("button", p.role ? roleNames(p) : t("No access"), "link"), who = cell("", p.name), as = cell("", p.applied_at ? word(p.job) : "—"), skills = cell("wrap about", p.skills || "—")
      who.append(make("small", p.email))
      if (p.applied_at) as.append(make("small", time(p.applied_at)))
      if (p.about) skills.append(make("small", p.about))
      if (p.link) skills.append(outside("Open the link", p.link))
      role.onclick = () => {
        $("w_roles").replaceChildren($("w_roles").firstElementChild, ...list.map(([id, name, duty]) => tick(id, name, duty)))
        fill($("d_who"), Object.fromEntries(p.roles.map((id) => [id, true])), p.name); $("d_who").dataset.id = p.id
      }
      return row(who, as, skills, cell("wrap", role))
    }))
    show("people")
  }

  const rights = { all: "See all projects", projects: "Make and change projects", team: "Put people into projects", customers: "Customers and their links", approvals: "Ask for approval", tasks: "Delete tasks" }
  function roleList() {
    document.title = t("Roles")
    $("r_head").replaceChildren(make("th", t("Role")), ...Object.values(rights).map((text) => make("th", t(text))))
    const line = (name, duty, has) => row(((c) => { if (duty) c.append(make("small", t(duty))); return c })(cell("wrap duty", name)), ...Object.keys(rights).map((key) => cell(has(key) ? "yes" : "muted", has(key) ? t("yes") : "—")))
    put($("r_rows"), [line(word("manager"), duties.manager, () => true), ...dash.roles.map((r) => { const open = make("button", r.name, "link"); open.onclick = () => roleForm(r); return line(open, r.duty, (key) => r.rights.includes(key)) }), line(word("staff"), duties.staff, () => false)])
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
    fill($("d_project"), p, changing ? "Edit project" : "New project")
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

  for (const [key, text] of Object.entries(rights)) $("r_rights").append(tick(key, text))
  const roleForm = (r) => { fill($("d_role"), { name: r.name, duty: r.duty, ...Object.fromEntries((r.rights || []).map((key) => [key, true])) }, r.id ? "Change role" : "New role"); $("d_role").dataset.id = r.id || ""; $("r_delete").hidden = !r.id }
  press($("d_who").querySelector("form"), async () => {
    const values = fields($("d_who").querySelector("form"))
    await api("PUT", "/people/" + encodeURIComponent($("d_who").dataset.id), { roles: Object.keys(values).filter((key) => values[key]) })
    $("d_who").close(); await route()
  })
  $("r_add").onclick = () => roleForm({})
  press($("d_role").querySelector("form"), async () => {
    const id = $("d_role").dataset.id, values = fields($("d_role").querySelector("form"))
    await api(id ? "PUT" : "POST", "/roles" + (id ? "/" + id : ""), { name: values.name, duty: values.duty, rights: Object.keys(rights).filter((key) => values[key]) })
    $("d_role").close(); await route()
  })
  press($("r_delete"), async () => { if (confirm(t("Delete this role?"))) { await api("DELETE", "/roles/" + $("d_role").dataset.id); $("d_role").close(); await route() } })

  $("ask").onclick = () => fill($("d_ask"), {})
  press($("d_ask").querySelector("form"), async () => { await api("POST", here() + "/approvals", fields($("d_ask").querySelector("form"))); $("d_ask").close(); await load() })
  press($("join"), async () => { await api("PUT", here() + "/team/" + encodeURIComponent($("j_user").value), { job: $("j_job").value }); await load() })
  const copy = async () => {
    const url = location.origin + S.client + "#" + view.project.code
    try { await navigator.clipboard.writeText(url); const done = $("copy").querySelector("span"); done.textContent = t("Copied"); setTimeout(() => { done.textContent = t("Copy link") }, 2000) } catch { prompt(t("Copy customer link"), url) }
  }
  press($("copy"), copy)
  options($("l_days"), [["7", t("7 days")], ["30", t("30 days")], ["90", t("90 days")], ["0", t("without an end")]], "30")
  press($("renew"), async () => { if (!linked(view.project) || confirm(t("Make a new link? The old one stops working."))) { await api("POST", here() + "/code", { days: +$("l_days").value }); await load(); if (view.project.code) await copy() } })
  press($("stop"), async () => { if (confirm(t("Remove the session? The link stops and the customer cannot open the project any more."))) { await api("DELETE", here() + "/code"); await load() } })
  press($("apply"), async () => { await api("POST", "/apply", Object.fromEntries(["name", "job", "skills", "link", "about"].map((k) => [k, $("a_" + k).value]))); await route() })
  for (const a of document.querySelectorAll("[data-view]")) a.onpointerenter = a.onfocus = () => warm(a.dataset.view)
  for (const a of document.querySelectorAll("[data-view]")) a.onclick = (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); go(a.dataset.view == "home" ? "" : "view=" + a.dataset.view) }
  $("menu").onclick = () => $("menu").setAttribute("aria-expanded", $("nav").parentElement.classList.toggle("open"))
  for (const b of document.querySelectorAll(".close")) b.onclick = () => b.closest("dialog").close()
  // View as: the server gives the rights of the role, only an admin can do it. It ends with the tab.
  const viewAs = (role) => { if (role) sessionStorage.viewAs = role; else delete sessionStorage.viewAs; me = null; return go("") }
  $("as").onchange = () => viewAs($("as").value)
  $("as_end").onclick = () => viewAs("")
  addEventListener("popstate", route)
  route()
}
