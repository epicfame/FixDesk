# 06 · Product Backlog & Sprint Plan

Pretend you're working in **1-week sprints** (adjust to your free time).
Story points (SP) use the Fibonacci scale: 1 (≤ 2 hours) · 2 (½ day) · 3 (1 day) · 5 (2 days) · 8 (3–4 days).

How to work:
1. Pick the top unfinished ticket in the active sprint.
2. Create a branch `feat/FE-xxx-short-name`.
3. Work until every AC in `02-requirements.md` + the Definition of Done is met.
4. Open a PR, self-review with the checklist, merge, tick the ticket here.

> Tip: copy these tables into GitHub Projects / Trello / Jira so it feels like the real thing.

---

## Sprint 0 — Foundation (± 13 SP)

| ID | Title | SP | Priority | Ref |
|---|---|:-:|:-:|---|
| FE-001 | Set up Next.js + strict TypeScript + ESLint + Prettier + husky/lint-staged/commitlint | 2 | P0 | 03 §4 |
| FE-002 | Integrate design tokens: globals.css, Jakarta & JetBrains fonts, `design-tokens.ts`, dark mode with `next-themes` | 2 | P0 | 04 |
| FE-003 | Install shadcn/ui + add a `success` Button variant; a `/playground` page (dev only) showing all base components | 2 | P1 | 04 §6 |
| FE-004 | Providers: QueryClient + Devtools, NuqsAdapter, ThemeProvider, Toaster | 1 | P0 | 05 §5 |
| FE-005 | Generate types from OpenAPI (`npm run gen:api`) + `lib/api-types.ts` | 1 | P0 | 03 §6 |
| FE-006 | `api-client.ts` (axios + refresh interceptor with a queue), `auth-cookies.ts`, `getApiError()` | 3 | P0 | 05 §1, §3 |
| FE-007 | Format helpers: local-time dates, relative time, SLA durations, file sizes, `en-US` numbers + **unit tests** | 2 | P1 | 04 §9 |

## Sprint 1 — Auth & App Shell (± 21 SP)

| ID | Title | SP | Priority | Ref |
|---|---|:-:|:-:|---|
| FE-010 | Login page (split layout, validation, API errors, dev demo accounts) | 3 | P0 | 02 §1.1 |
| FE-011 | Register page (strength meter, map 409 errors to fields) | 3 | P1 | 02 §1.2 |
| FE-012 | `proxy.ts` route guard + callbackUrl + `/admin/*` guard + 403 page | 2 | P0 | 02 §1.3 |
| FE-013 | `useCurrentUser()`, logout, cache clearing | 2 | P0 | 02 §1.3 |
| FE-014 | AppSidebar (role-based menu, persisted collapse, mobile drawer) | 5 | P0 | 02 §2.1 |
| FE-015 | AppHeader (breadcrumb, theme toggle, user menu) | 3 | P0 | 02 §2.2 |
| FE-016 | Shared components: StatusBadge, PriorityIndicator, SlaIndicator, UserAvatar, EmptyState, ErrorState, PageHeader + **tests** | 3 | P0 | 04 §6 |

## Sprint 2 — Core tickets (± 29 SP)

| ID | Title | SP | Priority | Ref |
|---|---|:-:|:-:|---|
| FE-020 | Ticket list: server-side DataTable (sort, pagination, keepPreviousData) | 5 | P0 | 02 §4.3 |
| FE-021 | Filter toolbar + preset tabs + filter chips + URL state (nuqs) | 5 | P0 | 02 §4.1–4.2 |
| FE-022 | Mobile card list + empty/error/skeleton states | 2 | P1 | 02 §4.3–4.4 |
| FE-023 | Create ticket form (RHF + Zod, priority radio cards, category select with icons) | 3 | P0 | 02 §5 |
| FE-024 | Attachment dropzone + sequential upload with progress | 3 | P1 | 02 §5 |
| FE-025 | Ticket detail: header, description, properties aside, SLA countdown card | 5 | P0 | 02 §6.1, §6.3 |
| FE-026 | Status actions (rendered from `allowedTransitions`, required-note dialog) | 3 | P0 | 02 §6.1 |
| FE-027 | Assign combobox + priority change + edit ticket (Sheet) | 3 | P0 | 02 §6.3, §6.5 |

## Sprint 3 — Collaboration & Dashboard (± 26 SP)

| ID | Title | SP | Priority | Ref |
|---|---|:-:|:-:|---|
| FE-030 | Comment thread + internal notes + Ctrl+Enter composer + **optimistic update** | 5 | P0 | 02 §6.2 |
| FE-031 | Activity history timeline (human-readable sentences) | 2 | P1 | 02 §6.2 |
| FE-032 | Attachment grid + image preview + delete | 2 | P1 | 02 §6.2 |
| FE-033 | Star rating (accessible) | 2 | P1 | 02 §6.3 |
| FE-034 | Staff dashboard: KPI cards + scope toggle | 3 | P0 | 02 §3.1 |
| FE-035 | Dashboard charts: trend (range), status donut, category bars, priority — lazy loaded | 5 | P0 | 02 §3.1 |
| FE-036 | Agent performance table + REQUESTER dashboard | 3 | P1 | 02 §3.1–3.2 |
| FE-037 | CSV export with active filters | 1 | P2 | 02 §4.5 |
| FE-038 | Bug fixes & polish from the sprint 2 review | 3 | P1 | — |

## Sprint 4 — Admin, Notifications, Settings (± 21 SP)

| ID | Title | SP | Priority | Ref |
|---|---|:-:|:-:|---|
| FE-040 | Notification bell (30s polling, popover, mark all as read) | 3 | P0 | 02 §2.2 |
| FE-041 | Notifications page (infinite scroll, date groups) | 3 | P1 | 02 §7 |
| FE-042 | Admin users (table, create, edit, activate/deactivate) | 5 | P0 | 02 §8 |
| FE-043 | Admin categories (color & icon picker, active toggle, delete) | 3 | P1 | 02 §9 |
| FE-044 | Profile & change password | 2 | P1 | 02 §10 |
| FE-045 | Accessibility & responsive audit (Lighthouse a11y ≥ 90) + fixes | 3 | P1 | 02 §12 |
| FE-046 | Frontend README (how to run, technical decisions, screenshots) | 2 | P0 | 07 |

## Sprint 5 — ⭐ Bonus (pick what interests you)

| ID | Title | SP |
|---|---|:-:|
| FE-050 | Drag & drop Kanban board (`@dnd-kit`) + optimistic update + rollback | 8 |
| FE-051 | ⌘K command palette + keyboard shortcuts | 3 |
| FE-052 | BFF with httpOnly cookies + proxy route handler | 8 |
| FE-053 | Playwright E2E for the main flow (login → create → resolve → close → rating) | 5 |
| FE-054 | Storybook for shared components | 3 |
| FE-055 | Survive chaos mode (`delay 1500ms`, `error rate 0.2`, `TTL 30s`) without bugs | 3 |

---

## 🔔 Change Requests (simulated changes from the Product Owner)

Do these **after Sprint 2 is done** — in real jobs, requirements often change mid-project. Bonus points if each change touches only a few files (a sign of clean architecture).

### CR-01 · Status labels renamed
> *"HR asked us to rename 'In Progress' to 'Being handled' and 'Waiting' to 'Waiting on info'. It must apply to every page."*

Expectation: you only need to change `design-tokens.ts`. If you had to change more than 1 file, write down why in your retro.

### CR-02 · Configurable table columns
> *"Agents want to hide table columns they don't need, and have that choice remembered."*

Expectation: a "Columns" dropdown (TanStack Table `columnVisibility`) + persisted via Zustand.

### CR-03 · SLA warning
> *"AT_RISK tickets assigned to me must stand out on the agent dashboard."*

Expectation: a "Needs attention" widget listing active tickets with `assigneeId=me` whose `sla.state` is `AT_RISK`/`BREACHED`, sorted by `dueAt asc`.

---

## 🐞 Known backend issues (bug-report practice)

The backend team "intentionally" left a few things you'll need to deal with on the frontend. Write a bug report (format in `07-evaluation-and-workflow.md`) when you find them, then build a frontend workaround:

1. `GET /tickets/{id}` doesn't include the attachment list — only `attachmentCount`. (A separate request is needed.)
2. No notification is created when the priority changes.
3. All dates are UTC — there is no pre-formatted field.
4. Find the rest yourself 😉
