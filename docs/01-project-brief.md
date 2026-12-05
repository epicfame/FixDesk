# 01 · Project Brief — FixDesk

> **Your role:** Frontend Engineer on the *Internal Tools* team at Lumen Electronics (a fictional company).
> **Your job:** build the FixDesk web app with **Next.js**. The backend, database, and Swagger docs are already provided by the backend team (`backend/` folder).

---

## 1. Background

Lumen Electronics has ~1,200 employees across its headquarters, factory, and warehouse. Until now, IT issues
(broken laptops, Wi-Fi drops, folder access requests, printer jams, ERP errors) have been reported through **personal WhatsApp chats** and **email** to individual IT staff.

The problems this causes:

| Problem | Impact |
|---|---|
| Reports get lost in personal chats | Many reports are forgotten; employees have to follow up again and again |
| No prioritization | Critical issues (ERP server down) can end up queued behind "I need a new mouse" |
| No data | The IT manager can't see each agent's workload or which issue categories are most common |
| No time standard | Employees have no idea when their issue will be fixed |

## 2. The solution: FixDesk

**FixDesk — IT Helpdesk & SLA Tracker** is an internal helpdesk app where:

- **Employees** create tickets, track progress, talk to IT, and rate the service.
- **IT agents** manage the ticket queue, change statuses, discuss (including internal notes), and keep tickets within SLA.
- **IT admins** monitor the performance dashboard and manage users & categories.

Tagline: **"Report it once. Consider it fixed."**

## 3. Business goals (measured after launch)

1. 100% of IT reports come in through FixDesk within 2 months.
2. SLA compliance ≥ 85%.
3. Average satisfaction rating ≥ 4.2 / 5.
4. The IT manager can see workload & trends without building reports by hand.

## 4. Personas

### 👩‍💼 Emily — Finance Staff (REQUESTER)
- 32 years old, uses a company laptop, often opens apps from her phone when away from her desk.
- *"I just want to know whether my report is being handled, and when it'll be fixed."*
- Needs: create a ticket fast (< 1 minute), get notified on updates, attach screenshots.

### 👨‍🔧 Ben — IT Support Agent (AGENT)
- 27 years old, handles 15–25 active tickets a day on a dual-monitor setup.
- *"I need to see which tickets are closest to breaching SLA and jump straight into them."*
- Needs: information-dense tables, quick filters ("Assigned to me", "Overdue"), keyboard shortcuts, internal notes.

### 👩‍💻 Diana — IT Manager (ADMIN)
- 40 years old, has a weekly meeting with the board of directors.
- *"I need numbers: how many tickets came in, how many breached SLA, which agent is the busiest."*
- Needs: a concise dashboard, CSV export, account & category management.

## 5. Scope

### ✅ In scope (required)
- Authentication (login, register, refresh token, logout, route & role protection)
- Dashboard (KPIs, trends, charts, agent performance)
- Ticket management: list + filters, create, detail, edit, change status, assign, comments, attachments, history, rating
- In-app notifications
- Admin: manage users & categories
- Profile & change password
- Responsive (desktop, tablet, mobile) & dark mode

### ⭐ Nice to have (bonus)
- Drag & drop Kanban board
- Command palette (⌘K / Ctrl+K)
- BFF with httpOnly cookies
- Playwright E2E tests, Storybook

### ❌ Out of scope
- Realtime websockets (polling is enough)
- Email notifications
- Multi-language support (English only)
- Changing the backend (treat it as another team's service — if you find a bug, write a *bug report*, see `07-evaluation-and-workflow.md`)

## 6. Glossary

| Term | Meaning |
|---|---|
| **Ticket** | A single issue report or request. Code format `FXD-YYMM-NNNN`, e.g. `FXD-2612-0007` |
| **Requester** | The employee who created the ticket |
| **Agent** | IT staff member who works on tickets |
| **Assignee** | The agent assigned to a ticket |
| **SLA** | *Service Level Agreement* — the resolution deadline. URGENT 4 hours, HIGH 8 hours, MEDIUM 24 hours, LOW 72 hours |
| **Overdue / Breached** | An active ticket that has passed its SLA deadline |
| **At risk** | An active ticket with ≤ 25% of its SLA time remaining |
| **Internal note** | A comment visible only to agents/admins |
| **First response** | The first time an agent responds (public comment / starts working) |

## 7. Ticket status (state machine)

```
            ┌──────────────► CANCELLED   (requester cancels)
            │
  OPEN ─────┴──► IN_PROGRESS ──► WAITING ──┐
                     │   ▲          │      │
                     │   └──────────┘      │
                     ▼                     ▼
                  RESOLVED ◄───────────────┘
                   │    │
          (close)  ▼    └──► IN_PROGRESS  (reopen: requester not satisfied)
                 CLOSED
```

| Status | UI label | Who usually moves it there |
|---|---|---|
| `OPEN` | Open | System (when the ticket is created) |
| `IN_PROGRESS` | In Progress | Agent |
| `WAITING` | Waiting | Agent (reason required) |
| `RESOLVED` | Resolved | Agent (solution required) |
| `CLOSED` | Closed | Requester (confirmation) |
| `CANCELLED` | Cancelled | Requester (reason required, only while OPEN) |

> 💡 You **don't** need to compute transitions yourself. The ticket detail endpoint returns `allowedTransitions` and `permissions` based on the viewer's role & the ticket status. Render buttons from that data.
