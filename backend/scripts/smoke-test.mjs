// Smoke test for every endpoint. The server must be running (npm run dev).
// This test MUTATES data -> run `npm run db:seed` afterwards.

const B = "http://localhost:4000/api/v1";
const ok = [];
const fail = [];
function check(name, cond, extra) {
  (cond ? ok : fail).push(name + (cond ? "" : "  => " + JSON.stringify(extra)?.slice(0, 300)));
}
async function call(method, path, token, body, raw) {
  const r = await fetch(B + path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && !raw && { "Content-Type": "application/json" }) },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json, headers: r.headers };
}
for (let i = 0; i < 40; i++) {
  try { await fetch("http://localhost:4000/health"); break; } catch { await new Promise((r) => setTimeout(r, 500)); }
}
const login = async (email) => (await call("POST", "/auth/login", null, { email, password: "Password123!" })).json.data;

let r = await call("POST", "/auth/login", null, { email: "admin@fixdesk.test", password: "salah" });
check("login wrong pw 401", r.status === 401 && r.json.error.code === "INVALID_CREDENTIALS", r);
r = await call("POST", "/auth/login", null, { email: "jake@fixdesk.test", password: "Password123!" });
check("login inactive 403", r.status === 403, r);
r = await call("POST", "/auth/login", null, { email: "bukan-email", password: "" });
check("login validation 400", r.status === 400 && r.json.error.details.length === 2, r);

const admin = await login("admin@fixdesk.test");
const agent = await login("ben@fixdesk.test");
const req = await login("emily@fixdesk.test");
check("login tokens", admin.accessToken && admin.refreshToken && admin.expiresIn === 900, admin);

r = await call("GET", "/auth/me", "garbage");
check("me bad token 401", r.status === 401, r);
r = await call("GET", "/auth/me", req.accessToken);
check("me ok", r.json.data.email === "emily@fixdesk.test", r);

// refresh rotation
r = await call("POST", "/auth/refresh", null, { refreshToken: req.refreshToken });
check("refresh ok", r.status === 200 && r.json.data.refreshToken !== req.refreshToken, r);
const r2 = await call("POST", "/auth/refresh", null, { refreshToken: req.refreshToken });
check("refresh reuse 401", r2.status === 401, r2);
req.accessToken = r.json.data.accessToken;

// list
r = await call("GET", "/tickets?limit=5&status=OPEN,IN_PROGRESS&sortBy=priority&sortOrder=desc", agent.accessToken);
check("list tickets", r.status === 200 && r.json.data.length === 5 && r.json.meta.total > 0, r);
check("list sorted by priority", r.json.data[0].priority === "URGENT", r.json.data.map((t) => t.priority));
r = await call("GET", "/tickets?limit=100", req.accessToken);
check("requester only own", r.json.data.every((t) => t.requester.email === "emily@fixdesk.test"), r.json.meta);
r = await call("GET", "/tickets?status=WRONG", agent.accessToken);
check("list bad status 400", r.status === 400, r);
r = await call("GET", "/tickets?search=wifi&overdue=false", agent.accessToken);
check("search", r.status === 200, r);
r = await call("GET", "/tickets?assigneeId=unassigned&dateFrom=2026-11-01", agent.accessToken);
check("filter unassigned+date", r.status === 200 && r.json.data.every((t) => !t.assignee), r);

// categories
const cats = (await call("GET", "/categories", req.accessToken)).json.data;
check("categories active only", cats.length === 8, cats.length);
r = await call("GET", "/categories?includeInactive=true", admin.accessToken);
check("categories incl inactive admin", r.json.data.length === 9, r.json.data.length);

// create ticket
r = await call("POST", "/tickets", req.accessToken, { title: "short", description: "x", categoryId: "" });
check("create validation", r.status === 400 && r.json.error.details.length === 3, r);
r = await call("POST", "/tickets", req.accessToken, {
  title: "Wireless mouse not detected",
  description: "The wireless mouse is not detected by the laptop after changing the batteries.",
  categoryId: cats[0].id,
  priority: "HIGH",
});
check("create ticket 201", r.status === 201 && /^FXD-\d{4}-\d{4}$/.test(r.json.data.code), r);
const t = r.json.data;
check("detail perms requester", t.permissions.canEdit && !t.permissions.canAssign && t.allowedTransitions.join() === "CANCELLED", t.permissions);

// requester cannot change priority
r = await call("PATCH", `/tickets/${t.id}`, req.accessToken, { priority: "URGENT" });
check("requester priority 403", r.status === 403, r);
r = await call("PATCH", `/tickets/${t.id}`, req.accessToken, { title: "Logitech wireless mouse not detected" });
check("requester edit title", r.status === 200, r);

// other requester can't see
const maya = await login("olivia@fixdesk.test");
r = await call("GET", `/tickets/${t.id}`, maya.accessToken);
check("other requester 403", r.status === 403, r);

// agent flow
r = await call("PATCH", `/tickets/${t.id}/status`, agent.accessToken, { status: "RESOLVED", note: "fixed and verified" });
check("invalid transition 422", r.status === 422, r);
r = await call("PATCH", `/tickets/${t.id}/status`, agent.accessToken, { status: "IN_PROGRESS" });
check("start progress + auto assign", r.status === 200 && r.json.data.assignee?.email === "ben@fixdesk.test", r);
r = await call("PATCH", `/tickets/${t.id}/status`, agent.accessToken, { status: "WAITING" });
check("waiting needs note", r.status === 400 && r.json.error.details[0].field === "note", r);
r = await call("POST", `/tickets/${t.id}/comments`, agent.accessToken, { body: "Internal note", isInternal: true });
check("internal comment", r.status === 201, r);
r = await call("POST", `/tickets/${t.id}/comments`, agent.accessToken, { body: "Hi, we're looking into it" });
check("public comment", r.status === 201, r);
r = await call("POST", `/tickets/${t.id}/comments`, req.accessToken, { body: "x", isInternal: true });
check("requester internal 403", r.status === 403, r);
r = await call("GET", `/tickets/${t.id}/comments`, req.accessToken);
check("requester hides internal", r.json.data.length === 1, r.json.data);
r = await call("GET", `/tickets/${t.id}/comments`, agent.accessToken);
check("agent sees internal", r.json.data.length === 2, r.json.data);

// assign
const agents = (await call("GET", "/users/agents", agent.accessToken)).json.data;
check("agents list", agents.length === 5 && "activeTicketCount" in agents[0], agents);
const siti = agents.find((a) => a.email === "sarah@fixdesk.test");
r = await call("PATCH", `/tickets/${t.id}/assign`, agent.accessToken, { assigneeId: siti.id });
check("assign", r.status === 200 && r.json.data.assignee.id === siti.id, r);
r = await call("PATCH", `/tickets/${t.id}/assign`, req.accessToken, { assigneeId: null });
check("requester assign 403", r.status === 403, r);
r = await call("PATCH", `/tickets/${t.id}`, agent.accessToken, { priority: "URGENT" });
check("agent priority change", r.status === 200 && r.json.data.priority === "URGENT", r);

// attachment
const fd = new FormData();
fd.append("file", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }), "proof.png");
r = await call("POST", `/tickets/${t.id}/attachments`, req.accessToken, fd, true);
check("upload png", r.status === 201 && r.json.data.url.includes("/uploads/"), r);
const att = r.json.data;
const fd2 = new FormData();
fd2.append("file", new Blob(["hello"], { type: "text/plain" }), "a.txt");
r = await call("POST", `/tickets/${t.id}/attachments`, req.accessToken, fd2, true);
check("upload txt 415", r.status === 415, r);
const fileRes = await fetch(att.url);
check("static file served", fileRes.status === 200, fileRes.status);
r = await call("DELETE", `/attachments/${att.id}`, maya.accessToken);
check("delete att other 403", r.status === 403, r);

// resolve, close, rate
r = await call("PATCH", `/tickets/${t.id}/status`, agent.accessToken, { status: "RESOLVED", note: "Replaced the USB receiver" });
check("resolved", r.status === 200 && r.json.data.resolvedAt, r);
r = await call("GET", `/tickets/${t.id}`, req.accessToken);
check("requester transitions resolved", r.json.data.allowedTransitions.join() === "CLOSED,IN_PROGRESS" && r.json.data.permissions.canRate, r.json.data);
r = await call("PATCH", `/tickets/${t.id}/status`, req.accessToken, { status: "CLOSED" });
check("requester close", r.status === 200 && r.json.data.closedAt, r);
r = await call("POST", `/tickets/${t.id}/rating`, req.accessToken, { rating: 5, comment: "Great" });
check("rating", r.status === 200 && r.json.data.rating === 5, r);
r = await call("POST", `/tickets/${t.id}/rating`, req.accessToken, { rating: 4 });
check("rating twice 403", r.status === 403, r);
r = await call("POST", `/tickets/${t.id}/comments`, req.accessToken, { body: "again" });
check("comment on closed 403", r.status === 403, r);
r = await call("GET", `/tickets/${t.id}/activities`, req.accessToken);
check("activities", r.json.data.length >= 7 && r.json.data.every((a) => !(a.type === "COMMENTED" && a.note === "internal")), r.json.data.map((a) => a.type));

// notifications
r = await call("GET", "/notifications/unread-count", req.accessToken);
check("unread count", typeof r.json.data.count === "number" && r.json.data.count > 0, r);
r = await call("GET", "/notifications?limit=3", req.accessToken);
check("notif list", r.json.data.length === 3 && r.json.meta, r);
r = await call("PATCH", `/notifications/${r.json.data[0].id}/read`, req.accessToken);
check("notif read", r.json.data.isRead === true, r);
r = await call("PATCH", "/notifications/read-all", req.accessToken);
check("notif read all", r.status === 200, r);

// dashboard
r = await call("GET", "/dashboard/summary", admin.accessToken);
check("summary admin", r.json.data.total === 151 && r.json.data.unassigned !== null, r.json.data);
console.log("SUMMARY", JSON.stringify(r.json.data));
r = await call("GET", "/dashboard/summary", req.accessToken);
check("summary requester", r.json.data.unassigned === null, r.json.data);
r = await call("GET", "/dashboard/trend?days=7", agent.accessToken);
check("trend", r.json.data.length === 7, r);
r = await call("GET", "/dashboard/by-category?scope=mine", agent.accessToken);
check("by-category", r.json.data.length === 9, r);
r = await call("GET", "/dashboard/by-priority", agent.accessToken);
check("by-priority", r.json.data.length === 4, r);
r = await call("GET", "/dashboard/agent-performance", req.accessToken);
check("agent perf requester 403", r.status === 403, r);
r = await call("GET", "/dashboard/agent-performance", admin.accessToken);
check("agent perf", r.json.data.length === 5, r);

// users admin
r = await call("GET", "/users?role=REQUESTER&isActive=false", admin.accessToken);
check("users filter", r.json.data.length === 1 && r.json.data[0].email === "jake@fixdesk.test", r);
r = await call("GET", "/users", agent.accessToken);
check("users agent 403", r.status === 403, r);
r = await call("POST", "/users", admin.accessToken, { name: "Test Agent", email: "ben@fixdesk.test", password: "Password123!", role: "AGENT", department: "IT" });
check("users dup 409", r.status === 409, r);
const adminMe = (await call("GET", "/auth/me", admin.accessToken)).json.data;
r = await call("PATCH", `/users/${adminMe.id}`, admin.accessToken, { isActive: false });
check("admin self deactivate 400", r.status === 400, r);

// categories admin
r = await call("POST", "/categories", admin.accessToken, { name: "Hardware" });
check("cat dup 409", r.status === 409, r);
r = await call("POST", "/categories", admin.accessToken, { name: "CCTV & Security", color: "#123456", icon: "cctv" });
check("cat create", r.status === 201 && r.json.data.slug === "cctv-security", r);
r = await call("DELETE", `/categories/${r.json.data.id}`, admin.accessToken);
check("cat delete", r.status === 204, r);
r = await call("DELETE", `/categories/${cats[0].id}`, admin.accessToken);
check("cat delete used 409", r.status === 409, r);

// export, meta, 404
const ex = await fetch(B + "/tickets/export?status=OPEN", { headers: { Authorization: `Bearer ${agent.accessToken}` } });
const csv = await ex.text();
check("export csv", ex.status === 200 && ex.headers.get("content-disposition")?.includes(".csv") && csv.split("\n").length > 2, ex.status);
r = await call("GET", "/meta/enums", req.accessToken);
check("meta enums", r.json.data.slaHours.URGENT === 4, r);
r = await call("GET", "/nope", req.accessToken);
check("404 route", r.status === 404, r);
r = await call("DELETE", `/tickets/${t.id}`, admin.accessToken);
check("admin delete ticket", r.status === 204, r);

// logout
r = await call("POST", "/auth/logout", null, { refreshToken: admin.refreshToken });
check("logout", r.status === 204, r);

const docs = await fetch("http://localhost:4000/docs/");
check("swagger ui", docs.status === 200, docs.status);
const spec = await (await fetch("http://localhost:4000/docs/openapi.json")).json();
check("openapi json", Object.keys(spec.paths).length > 20, Object.keys(spec.paths).length);

console.log(`PASS ${ok.length}`);
console.log(`FAIL ${fail.length}`);
for (const f of fail) console.log("  ✗ " + f);
