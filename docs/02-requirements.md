# 02 · Functional Requirements (Main Assignment)

This document is the **specification** you need to implement. Every page has **Acceptance Criteria (AC)**.
A backlog ticket is done when all of its AC are met + it satisfies the *Definition of Done* (see `07-evaluation-and-workflow.md`).

Visual reference: open `design/mockup/index.html` in your browser.
API reference: `http://localhost:4000/docs` (Swagger).

---

## 0. Sitemap & access rights

| Route | Page | REQUESTER | AGENT | ADMIN |
|---|---|:-:|:-:|:-:|
| `/login` | Login | public | public | public |
| `/register` | Employee registration | public | public | public |
| `/dashboard` | Dashboard | ✅ (own data) | ✅ | ✅ |
| `/tickets` | Ticket list | ✅ ("My Tickets") | ✅ ("All Tickets") | ✅ |
| `/tickets/new` | Create ticket | ✅ | ✅ | ✅ |
| `/tickets/[id]` | Ticket detail | ✅ (own only) | ✅ | ✅ |
| `/board` | Kanban board ⭐ | ❌ | ✅ | ✅ |
| `/notifications` | All notifications | ✅ | ✅ | ✅ |
| `/admin/users` | Manage users | ❌ | ❌ | ✅ |
| `/admin/categories` | Manage categories | ❌ | ❌ | ✅ |
| `/settings/profile` | My profile | ✅ | ✅ | ✅ |
| `/settings/security` | Change password | ✅ | ✅ | ✅ |

Pages a role isn't allowed to access → show a **403 "Access denied"** page (not a blank screen or a crash).

---

## 1. Authentication

### 1.1 Login — `/login`
Layout: split screen. Left: brand panel (navy, illustration/pattern, tagline); right: the form. On mobile the left panel is hidden.

**AC**
- [ ] Fields: Email, Password (with a 👁 show/hide button), "Remember me" checkbox (optional, may be decorative).
- [ ] Client-side validation (Zod): valid email format, password required. Errors show below the field and appear **after blur or submit** (not while typing the first character).
- [ ] The "Sign in" button shows a spinner & is disabled during the request; the form can't be submitted twice.
- [ ] `INVALID_CREDENTIALS` error → red alert above the form: "Incorrect email or password".
- [ ] 403 error (inactive account) → alert showing the API message.
- [ ] On success → redirect to `callbackUrl` (query param) if present, otherwise `/dashboard`. Toast "Welcome back, {name}!".
- [ ] **Development mode only** (`process.env.NODE_ENV === "development"`): show 3 "Demo account" chips (Admin / Agent / Employee) that autofill the form.
- [ ] A logged-in user opening `/login` → redirected to `/dashboard`.

### 1.2 Register — `/register`
**AC**
- [ ] Fields: Full name, Email, Department (Select: Finance, HR, Marketing, Sales, Production, Warehouse, Purchasing, Customer Service, IT, Other), Phone (optional, e.g. `+1 555 0100`), Password, Confirm password.
- [ ] Password strength indicator (weak/medium/strong) + rules checklist: at least 8 characters, an uppercase letter, a number.
- [ ] Confirm password must match (Zod `refine`).
- [ ] 409 error from the API → shown as an error **on the Email field** (use React Hook Form's `setError`, mapped from `error.details`).
- [ ] On success → automatically signed in (the API returns tokens) → redirect to `/dashboard`.

### 1.3 Session, tokens & route protection
**AC**
- [ ] Access token & refresh token are stored in cookies (see `05-api-integration.md` for details & the BFF option).
- [ ] `proxy.ts` (Next.js 16) / `middleware.ts` (Next.js 15): private route without a token → redirect to `/login?callbackUrl=<path>`.
- [ ] When the API returns `401 TOKEN_EXPIRED`: call `/auth/refresh` **only once**, even if 5 parallel requests fail, then automatically retry the failed requests. The user must not notice anything.
- [ ] If the refresh fails → clear the tokens, clear the React Query cache, redirect to `/login`, toast "Your session has expired. Please sign in again."
- [ ] The current user's data (`/auth/me`) is available globally (a `useCurrentUser()` hook), used to show name/role & guard menu items.
- [ ] Logout from the user menu: call `/auth/logout`, delete cookies, `queryClient.clear()`, redirect to `/login`.

> 🧪 **How to test the refresh flow:** set `ACCESS_TOKEN_TTL=30s` in `backend/.env`, restart the backend, then use the app for more than 30 seconds.

---

## 2. App Shell (layout after login)

### 2.1 Sidebar
- [ ] Navy background (`bg-sidebar`), FixDesk logo at the top, menu grouped as:
  - **Main:** Dashboard, Tickets (label "My Tickets" for REQUESTER, "All Tickets" for staff), Board ⭐ (staff), Notifications (with unread badge)
  - **Admin** (ADMIN only): Users, Categories
  - **Account:** Profile, Security
- [ ] A prominent "+ New Ticket" button at the top of the sidebar.
- [ ] The active menu item is highlighted based on the route (including sub-routes, e.g. `/tickets/abc` → Tickets is active).
- [ ] Can be collapsed to icon-only (72px wide) with tooltips; the collapsed state is **persisted** (Zustand + persist to localStorage).
- [ ] < 1024px: the sidebar becomes a drawer (shadcn `Sheet`) opened from a hamburger button in the header.
- [ ] Bottom: user card (initials avatar, name, role badge).

### 2.2 Header
- [ ] Breadcrumb for the current page (e.g. `Tickets / FXD-2612-0007`).
- [ ] Search button → opens the Command Palette ⭐ (or at minimum a search input that navigates to `/tickets?search=`).
- [ ] Notification bell: unread count badge from `GET /notifications/unread-count`, **polled every 30 seconds** (`refetchInterval`) and refetched on window focus.
- [ ] Clicking the bell → Popover with the 5 latest notifications + "Mark all as read" button + "View all" link.
- [ ] Theme toggle Light / Dark / System (`next-themes`), with no flicker on reload.
- [ ] User menu (Dropdown): Profile, Security, Log out.

### 2.3 Global states
- [ ] `loading.tsx` / skeleton for every page — **skeletons must resemble the real layout**, not a spinner in the middle of the screen.
- [ ] `error.tsx` with a "Try again" button.
- [ ] Custom `not-found.tsx` (illustration/icon + button back to the dashboard).
- [ ] Toast (`sonner`) for every mutation success/failure.

---

## 3. Dashboard — `/dashboard`

### 3.1 AGENT & ADMIN view
- [ ] Header: "Good morning/afternoon/evening, {first name} 👋" (based on the user's local time) + today's date formatted as `Saturday, December 5, 2026`.
- [ ] Segmented control **"All tickets" / "Assigned to me"** → sends `scope=all|mine` to every dashboard endpoint. State is stored in the URL (`?scope=mine`).
- [ ] **6 KPI cards** from `GET /dashboard/summary`:
  | Card | Field | Notes |
  |---|---|---|
  | Active tickets | `active` | sub-text: Open / In Progress / Waiting breakdown |
  | Overdue | `overdue` | red when > 0, click → `/tickets?overdue=true` |
  | Unassigned | `unassigned` | click → `/tickets?assigneeId=unassigned` |
  | Avg. resolution time | `avgResolutionHours` | format "20.2 hrs" |
  | SLA compliance | `slaComplianceRate` | format "84.4%" + progress bar |
  | Satisfaction | `avgRating` | "4.0 / 5" + stars + "from 61 ratings" |
- [ ] **Trend chart** (Area/Line chart, Recharts): tickets created vs resolved; range options 7 / 14 / 30 / 90 days; tooltip in English; X-axis labels formatted `Dec 5`.
- [ ] **Donut chart** of status distribution (use `byStatus` from the summary), colors from the status tokens.
- [ ] **Horizontal bar chart** of tickets per category (`/dashboard/by-category`), bar color = `category.color`.
- [ ] **Active tickets per priority** (`/dashboard/by-priority`) — bar/stacked/list, your choice.
- [ ] **Agent performance table** (`/dashboard/agent-performance`): avatar+name, active, resolved, avg. hours, SLA % (green ≥ 85, amber 70–84, red < 70), rating.
- [ ] Every widget has its **own loading skeleton & error state** (one failing endpoint must not break the whole dashboard).

### 3.2 REQUESTER view
- [ ] KPIs: Active tickets, Waiting on me (status WAITING), Resolved, Average rating I've given.
- [ ] "My recent tickets" — the 5 latest tickets (`GET /tickets?limit=5`).
- [ ] Empty state when the user has no tickets yet: illustration + "Create your first ticket" button.
- [ ] Does not show the agent performance widget or the scope segmented control.

---

## 4. Ticket List — `/tickets`

### 4.1 Preset views (tabs)
| Tab | Query | Role |
|---|---|---|
| All | – | everyone |
| Active | `status=OPEN,IN_PROGRESS,WAITING` | everyone |
| Assigned to me | `assigneeId=me` | staff |
| Unassigned | `assigneeId=unassigned&status=OPEN,IN_PROGRESS,WAITING` | staff |
| Overdue | `overdue=true` | everyone |

### 4.2 Filter toolbar
- [ ] Search (code/title/description) with a **400ms debounce**.
- [ ] Filters: **Status** (multi-select with checkboxes + colored badges), **Priority** (multi-select), **Category** (select), **Assignee** (combobox: Me, Unassigned, list of agents — staff only), **Created date** (date range picker).
- [ ] Active filters are shown as removable chips + a "Reset filters" button.
- [ ] **All state (tab, search, filters, sort, page, limit) lives in the URL** via `nuqs`. Copy the link → open it in a new tab → exactly the same view. The browser back button works.
- [ ] Changing filters/search resets `page` to 1.

### 4.3 Table (desktop ≥ 768px)
| Column | Content | Sortable |
|---|---|:-:|
| Code | `FXD-2612-0007` in monospace, copyable (copy icon on hover) | ✅ `code` |
| Title | title (1-line truncate) + below it a colored category badge & 💬 comment / 📎 attachment counts | ✅ `title` |
| Status | `StatusBadge` | – |
| Priority | `PriorityIndicator` (signal icon + label) | ✅ `priority` |
| Requester | avatar + name (staff only) | – |
| Assignee | avatar + name, or gray "Unassigned" text | – |
| SLA | `SlaIndicator`: "2h 15m left" (green/amber) / "Overdue by 3h" (red) / "Met" | ✅ `dueAt` |
| Created | relative "3 hours ago", tooltip with the full local date | ✅ `createdAt` |

- [ ] Use **TanStack Table** (server-side sorting & pagination, `manualPagination: true`).
- [ ] Clicking a row → detail page. Rows are keyboard focusable (Tab) and open with Enter.
- [ ] Pagination: "Showing 11–20 of 150 tickets", prev/next + page numbers, page size options 10/20/50.
- [ ] When changing pages, **the previous data stays visible** (with a thin loading indicator) — no flashing back to skeletons (`placeholderData: keepPreviousData`).
- [ ] < 768px: render as a **card list**, not a table.

### 4.4 Special states
- [ ] Initial load: 10-row skeleton.
- [ ] Empty with no filters: "No tickets yet" + create-ticket CTA.
- [ ] Empty because of filters: "No tickets match your filters" + reset filters button.
- [ ] Error: message + "Try again" button (`refetch`).

### 4.5 Export
- [ ] "Export CSV" button (staff) → `GET /tickets/export` **with the active filters** → downloads the file (blob + `Content-Disposition` filename). The button shows a loading state while exporting.

---

## 5. Create Ticket — `/tickets/new`

- [ ] 2-column layout (wide screens): form on the left, "How to write a good report" tips panel on the right.
- [ ] **Title** — required, 10–120 characters, counter `23/120`.
- [ ] **Category** — required, Select with icons (lucide, from `category.icon`) & color dots. Data from `GET /categories`.
- [ ] **Priority** — 4 radio cards; each card shows the label, a short description & the SLA target:
  - Low — *"Doesn't block my work"* — 72 hours
  - Medium — *"Partially blocks my work"* (default) — 24 hours
  - High — *"My work is blocked"* — 8 hours
  - Urgent — *"Affects many people / operations"* — 4 hours
- [ ] **Description** — required, min 20 characters, auto-growing textarea, counter.
- [ ] **Attachments** — dropzone (drag & drop + click), max 5 files, PNG/JPG/WEBP/PDF, max 5 MB per file. Validated **on the client before uploading**. Show a thumbnail preview (images) / PDF icon + size (format `245 KB`) + remove button.
- [ ] Submit: `POST /tickets` → then upload attachments one by one to `POST /tickets/{id}/attachments` (multipart) with a **per-file progress bar**. If any upload fails, the ticket is still saved; show a warning toast + the list of failed files.
- [ ] On success → toast "Ticket FXD-xxxx created" → redirect to the detail page.
- [ ] "Cancel" button → go back; if the form is dirty, confirm "Discard changes?".
- [ ] Validation errors from the API (`details[]`) are mapped to their fields.

---

## 6. Ticket Detail — `/tickets/[id]`

### 6.1 Header
- [ ] Code (monospace, copyable) • Title (h1) • `StatusBadge` • `PriorityIndicator`.
- [ ] Meta: "Opened by **Emily Clark** (Finance) · 3 hours ago".
- [ ] **Status action buttons** rendered from `allowedTransitions`. Button labels:
  | Target | Label | Variant |
  |---|---|---|
  | IN_PROGRESS (from OPEN/WAITING) | Start working | primary |
  | IN_PROGRESS (from RESOLVED) | Reopen | outline |
  | WAITING | Mark as waiting | outline |
  | RESOLVED | Mark as resolved | success |
  | CLOSED | Confirm & close | primary |
  | CANCELLED | Cancel ticket | destructive-outline |
- [ ] Statuses that require a note (WAITING, RESOLVED, CANCELLED) → open a **Dialog** with a required textarea (min 5 chars). Other statuses execute immediately.
- [ ] "⋯" menu: Edit ticket (`permissions.canEdit`), Copy link, Delete ticket (`permissions.canDelete`, with an AlertDialog asking to type the ticket code ⭐).
- [ ] 422 error from the API → error toast with the API message (this can happen when someone else already changed the status → also refetch the detail).

### 6.2 Left column (content)
- [ ] **Description** — preserves whitespace & line breaks.
- [ ] **Attachments** — card grid: image thumbnail (click → lightbox/preview dialog), PDF icon (click → opens a new tab), name, size, uploader. Delete button (uploader/admin only, with confirmation). "+ Add attachment" button when `canUploadAttachment`.
- [ ] **Tabs: Conversation | History**
  - **Conversation** (`GET /tickets/{id}/comments`)
    - Thread: avatar, name, role badge (IT Agent), relative time.
    - **Internal notes** look different: light amber background + 🔒 icon + label "Internal note — not visible to the requester".
    - Composer at the bottom: textarea, "Internal note" toggle (only when `canAddInternalNote`), send with the button or **Ctrl/⌘ + Enter**.
    - **Optimistic update**: the comment appears immediately (60% opacity) before the response; roll back + toast on failure.
    - When `canComment = false` → replace the composer with "This ticket is closed".
  - **History** (`GET /tickets/{id}/activities`) — vertical timeline with human-readable sentences:
    - `CREATED` → "**Emily** created the ticket"
    - `STATUS_CHANGED` → "**Ben** changed the status from `Open` to `In Progress`" + the note (if any) in a blockquote
    - `ASSIGNED` → "**Diana** assigned it to **Ben**" / "removed the assignee"
    - `PRIORITY_CHANGED`, `COMMENTED`, `ATTACHMENT_ADDED`, `RATED` ("rated ★★★★★"), `UPDATED`

### 6.3 Right column (properties, sticky, 320px wide)
- [ ] **SLA card**: state (`sla.state`) with color, countdown "3 hours 2 minutes left" that **updates every minute without refetching**, progress bar of time used, due date.
- [ ] **Assignee**: avatar+name. Staff: Combobox to pick an agent (`GET /users/agents`) showing workload "6 active tickets"; "Assign to me" shortcut; "Unassign" option.
- [ ] **Priority**: staff can change it via a Select (`PATCH /tickets/{id}` `{priority}`) — show a note that the SLA deadline will be recalculated.
- [ ] **Category**, **Requester** (name, department, email, phone), **Created**, **First response**, **Resolved**, **Closed** (format `Dec 5, 2026, 2:30 PM`).
- [ ] **Rating card**: when `permissions.canRate` → 5 interactive stars (hover state, keyboard accessible) + optional textarea + submit button. When a rating already exists → show the stars + comment (read only).

### 6.4 Data & cache
- [ ] After any mutation (status, assign, priority, comment, attachment, rating), invalidate the related queries: detail, comments/activities, ticket list, dashboard, unread count.
- [ ] 403 → "You don't have access to this ticket" component. 404 → `notFound()`.
- [ ] Mobile: the right column moves above the content (or into a "Ticket details" accordion).

### 6.5 Edit ticket
- [ ] Sheet/Dialog with a form for title, category, description (+ priority for staff), initial values from the detail data, save button disabled when nothing changed (`formState.isDirty`).

---

## 7. Notifications — `/notifications`
- [ ] Tabs "All" / "Unread" (`unreadOnly=true`).
- [ ] **Infinite scroll** (`useInfiniteQuery` + IntersectionObserver), 20 per page.
- [ ] Item: icon per `type` (TICKET_CREATED ✚, TICKET_ASSIGNED 👤, STATUS_CHANGED ↻, NEW_COMMENT 💬), title, message, relative time, blue dot when unread, grouped into "Today", "Yesterday", "This week", "Older".
- [ ] Clicking an item → `PATCH /notifications/{id}/read` → navigate to the related ticket.
- [ ] "Mark all as read" button → updates the bell badge instantly (optimistic).

---

## 8. Admin — Users — `/admin/users`
- [ ] Table: avatar+name+email, role badge, department, status (Active/Inactive), last login (relative), actions.
- [ ] Search (debounced), role filter, status filter, sort (name, email, created, last login), pagination — all in the URL.
- [ ] **Add user** (Dialog): name, email, role, department, phone, password (with a "Generate" random password button). 409 → email field.
- [ ] **Edit** (Dialog): name, role, department, phone.
- [ ] **Activate/deactivate** via a Switch + AlertDialog confirmation ("The user won't be able to sign in and their active sessions will be ended").
- [ ] The row of the currently signed-in admin: Switch & role change are **disabled** + tooltip "You can't change your own account".

## 9. Admin — Categories — `/admin/categories`
- [ ] Card grid / table: icon in a `color`-tinted box, name, description, ticket count, active status (Switch that `PATCH`es directly).
- [ ] "Show inactive" toggle → `includeInactive=true`.
- [ ] Add/Edit (Dialog): name, description, **color picker** (8 preset swatches from the tokens + hex input), **icon picker** (grid of 12–20 lucide icons), live badge preview.
- [ ] Delete: disabled when `ticketCount > 0` with tooltip "Used by N tickets — deactivate it instead". If the API returns 409, show its message.

## 10. Settings
### 10.1 Profile — `/settings/profile`
- [ ] Form with name, department, phone (email & role read-only). Save button disabled when nothing changed. After success, the name in the sidebar/header updates too (update the `me` cache).

### 10.2 Security — `/settings/security`
- [ ] Form with current password, new password (+ strength meter), confirmation.
- [ ] Success (204) → toast "Password changed. Please sign in again." → forced logout.
- [ ] "Current password is incorrect" error → on the `currentPassword` field.

---

## 11. ⭐ Bonus
| Feature | Details |
|---|---|
| **Kanban board** `/board` | Columns OPEN, IN_PROGRESS, WAITING, RESOLVED (max 50 cards/column, assignee & priority filters). Dragging a card between columns → `PATCH status`. Validate against the transition rules; if a note is required → open the dialog; if cancelled/failed → the card snaps back (optimistic + rollback). Library: `@dnd-kit`. |
| **Command palette** | ⌘K / Ctrl+K: search tickets (by code/title, debounced), quick page navigation, actions "New ticket", "Toggle theme". shadcn `Command`. |
| **Keyboard shortcuts** | `c` new ticket, `/` focus search, `g d` dashboard, `g t` tickets. Show the list with `?`. |
| **BFF + httpOnly cookie** | See `05-api-integration.md` section 7. |
| **Advanced testing** | Playwright E2E: login → create ticket → agent resolves → requester closes & rates. |
| **Storybook** | Stories for StatusBadge, PriorityIndicator, SlaIndicator, EmptyState, DataTable. |
| **Chaos-proof** | The app stays usable with `SIMULATE_DELAY_MS=1500` and `SIMULATE_ERROR_RATE=0.2` (retries, error boundaries, skeletons). |

---

## 12. Non-functional requirements

| Aspect | Target |
|---|---|
| **Responsive** | 360px (phone) – 1920px. No horizontal page scroll (tables may scroll inside their container). |
| **Accessibility** | Every action is keyboard accessible, visible focus ring, `aria-label` on icon buttons, text contrast ≥ 4.5:1, form errors linked via `aria-describedby`. Target Lighthouse Accessibility ≥ 90. |
| **Performance** | Lighthouse Performance ≥ 80 (production build). No unnecessary duplicate requests (check the Network tab). Charts & the dropzone are lazy loaded (`next/dynamic`). |
| **Locale & formats** | All UI copy in English. Dates shown in the **user's local timezone** with the `en-US` locale (`Dec 5, 2026, 2:30 PM`). Decimals use a dot (`20.2`). |
| **Security** | Never `console.log` tokens. Never put tokens in URLs. Escape output (React's default) — never use `dangerouslySetInnerHTML` for user input. |
| **Code quality** | TypeScript strict, 0 ESLint errors, no `any` (unless justified with a comment). |
