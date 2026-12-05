# FixDesk — IT Helpdesk & SLA Tracker (Next.js Frontend Challenge)

> *"Report it once. Consider it fixed."*

A practice project that simulates working as a **Frontend Engineer** at a company.
The backend, database, Swagger docs, design tokens, mockups, requirements, and backlog are **already provided**.
Your job: build the frontend with **Next.js** according to the spec.

Suggested GitHub repo name: **`fixdesk`**

![stack](https://img.shields.io/badge/Next.js-16-black) ![stack](https://img.shields.io/badge/TypeScript-strict-3178c6) ![stack](https://img.shields.io/badge/Tailwind-v4-38bdf8) ![stack](https://img.shields.io/badge/shadcn%2Fui-✓-111) ![stack](https://img.shields.io/badge/TanStack_Query-v5-ff4154)

---

## 📁 What's in this repo

```
.
├── backend/                 ✅ DONE — REST API: Express + Prisma + SQLite + Swagger
│   ├── prisma/schema.prisma    database schema (8 tables)
│   ├── prisma/seed.ts          dummy data: 18 users, 9 categories, 150 tickets
│   ├── openapi/openapi.yaml    API contract (OpenAPI 3)
│   ├── scripts/smoke-test.mjs  71 automated tests covering every endpoint
│   └── src/                    API source code
├── design/
│   ├── tokens/              ✅ design tokens: tokens.json · globals.css · tokens.ts
│   └── mockup/index.html    ✅ hi-fi mockup of every screen (open in a browser)
├── docs/                    📋 THE ASSIGNMENT / SPEC
│   ├── 01-project-brief.md            background, personas, scope, state machine
│   ├── 02-requirements.md             ⭐ requirements & acceptance criteria per page
│   ├── 03-tech-stack.md               required/forbidden libraries, folder structure, conventions
│   ├── 04-design-system.md            colors, typography, component specs, microcopy
│   ├── 05-api-integration.md          auth flow, refresh token, error handling, seed accounts
│   ├── 06-backlog.md                  sprint plan FE-001…FE-055 + change requests
│   └── 07-evaluation-and-workflow.md  DoD, PR template, scoring rubric, demo
└── frontend/                🚧 YOUR WORK — create the Next.js project here
```

## 🚀 Running the backend

Requires **Node.js ≥ 20**.

```bash
cd backend
npm install          # npm v11+: if you see an "install scripts blocked" warning,
                     # run: npm install-scripts approve @prisma/client prisma @prisma/engines esbuild
npx prisma db push   # create the SQLite database (backend/prisma/dev.db)
npm run db:seed      # load the dummy data
npm run dev          # http://localhost:4000
```

| URL | What |
|---|---|
| http://localhost:4000/docs | **Swagger UI** (click *Authorize* after logging in) |
| http://localhost:4000/docs/openapi.json | OpenAPI JSON (to generate TS types) |
| http://localhost:4000/api/v1 | API base URL |

Other commands (inside the `backend` folder):

| Command | What it does |
|---|---|
| `npm run db:seed` | Reset the data to its initial state |
| `npm run db:reset` | Drop & recreate the database + seed |
| `npm run db:studio` | Browse the database in your browser (Prisma Studio) |
| `npm run test:api` | Smoke-test every endpoint (server must be running; it modifies data → re-seed afterwards) |

### Demo accounts (password: `Password123!`)
| Role | Email |
|---|---|
| Admin | `admin@fixdesk.test` |
| IT Agent | `ben@fixdesk.test` · `sarah@fixdesk.test` · `andre@fixdesk.test` · `yusuf@fixdesk.test` |
| Employee | `emily@fixdesk.test` · `olivia@fixdesk.test` · `marcus@fixdesk.test` · … |
| Inactive | `jake@fixdesk.test` |

## 🧭 Getting started

1. Read `docs/01-project-brief.md` → understand the product.
2. Open `design/mockup/index.html` in a browser → see the target UI.
3. Try every endpoint in Swagger with the 3 different roles.
4. Follow `docs/03-tech-stack.md` §4 to set up the project in the `frontend/` folder.
5. Work through the backlog in `docs/06-backlog.md` starting at **FE-001**, one branch + PR per ticket.
6. Score yourself with the rubric in `docs/07-evaluation-and-workflow.md`.

## 🧪 Practice mode (chaos mode)

In `backend/.env`:
```bash
SIMULATE_DELAY_MS=1500     # every request is slow → practice skeletons/loading
SIMULATE_ERROR_RATE=0.2    # 20% of GETs fail with 503 → practice error states & retries
ACCESS_TOKEN_TTL=30s       # tokens expire quickly → practice refresh tokens
```

## 🗄️ Database schema (summary)

```
User ─┬─< Ticket (requester) >── Category
      ├─< Ticket (assignee)
      ├─< Comment >──── Ticket
      ├─< Attachment >─ Ticket
      ├─< TicketActivity >─ Ticket
      ├─< Notification
      └─< RefreshToken
```
Full details: `backend/prisma/schema.prisma`.
