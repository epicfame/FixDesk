# 07 · Evaluation, Definition of Done & Workflow

## 1. Definition of Done (per backlog ticket)

A ticket may be merged when **all** of these are true:

- [ ] Every Acceptance Criterion in `02-requirements.md` for that feature is met.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test` pass with no errors.
- [ ] The UI is checked at **360px, 768px, 1440px** and in **light + dark mode**.
- [ ] Loading, empty, and error states exist (where relevant).
- [ ] No hard-coded colors/labels (use tokens).
- [ ] No `console.log`, `any`, dead code, or TODOs without a ticket number.
- [ ] UI copy is in English and follows the microcopy guidelines.
- [ ] Commits follow Conventional Commits.
- [ ] The PR has a description + screenshots / GIF.

## 2. Pull Request template

Save as `.github/pull_request_template.md`:

```markdown
## Ticket
FE-0xx — <title>

## What changed
- ...

## Screenshots / GIF
| Desktop | Mobile | Dark |
|---|---|---|
| | | |

## How to test
1. Log in as `ben@fixdesk.test`
2. ...

## Checklist
- [ ] AC met
- [ ] Lint, typecheck, tests pass
- [ ] Responsive 360 / 768 / 1440
- [ ] Light & dark mode
- [ ] Loading / empty / error states
- [ ] No hard-coded colors/labels
```

## 3. Bug report template (to the backend team)

```markdown
**Title:** [API] <short summary>
**Endpoint:** METHOD /path
**Steps to reproduce:**
1. ...
**Expected:** ...
**Actual:** ... (include the JSON response)
**Impact on the frontend:** ...
**Temporary workaround:** ...
```

---

## 4. Scoring rubric (total 100)

| Area | Weight | Full marks when… |
|---|:-:|---|
| **Functionality** | 30 | All P0 & P1 features work per the AC; roles & permissions are correct; no crashes |
| **Architecture & code quality** | 20 | Clean feature-based structure; types generated from OpenAPI; no duplication; reusable hooks & components; query key factory; CR-01 needs only 1 file change |
| **UI/UX & design fidelity** | 20 | Close to the mockup; consistent tokens; responsive; dark mode; good microcopy; accessible |
| **Data & state management** | 15 | Refresh token safe from race conditions; correct cache invalidation; optimistic updates; URL state; no unnecessary requests |
| **Testing** | 10 | Unit tests for format helpers; component tests for shared components & forms (validation, submit); MSW for API mocks |
| **Git & documentation** | 5 | Clean commits; one PR per ticket; clear README (how to run, technical decisions, screenshots) |
| ⭐ **Bonus** | +15 | Kanban, ⌘K, BFF, Playwright, Storybook, surviving chaos mode (max +15) |

### Result levels
| Score | Equivalent to |
|---|---|
| 90+ | Ready for a **Mid-level** Frontend Engineer role |
| 75–89 | Strong **Junior+**, job-ready |
| 60–74 | Junior — fundamentals are there, architecture/state needs work |
| < 60 | Revisit the weak areas, especially data fetching & forms |

---

## 5. Final demo checklist (like a sprint review)

Record a 5–7 minute video / run a live demo:

1. Log in as **Emily** (REQUESTER) → requester dashboard → create a ticket with 2 attachments.
2. Log in as **Ben** (AGENT) in another browser / incognito → notification bell count goes up → open the ticket → *Start working* → write an internal note + a public comment → *Mark as waiting*.
3. Back to Emily → see the public comment (the internal note is **not visible**) → reply.
4. Ben → *Mark as resolved* with a note.
5. Emily → *Confirm & close* → give a 5-star rating.
6. Log in as **Diana** (ADMIN) → dashboard (rating & charts changed) → filter overdue tickets → export CSV → deactivate a user → add a category.
7. Show: resizing to mobile, dark mode, copying a filtered URL into a new tab, chaos mode.

## 6. Interview questions you should be able to answer after this project

- Why is server state (React Query) kept separate from client state (Zustand)?
- How do you prevent a race condition when refreshing tokens?
- When do you use Server Components vs Client Components in this project?
- What are the benefits of storing filters in the URL?
- How do you implement an optimistic update & rollback?
- Why generate API types from OpenAPI instead of writing them by hand?
- How do design tokens make CR-01 a 1-file change?
- What's the trade-off between tokens in regular cookies vs httpOnly + BFF?
