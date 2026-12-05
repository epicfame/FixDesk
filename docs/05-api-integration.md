# 05 · API Integration Guide

- **Swagger UI:** http://localhost:4000/docs (click *Authorize* to try endpoints that need a token)
- **OpenAPI JSON:** http://localhost:4000/docs/openapi.json
- **Base URL:** `http://localhost:4000/api/v1`
- **Attachment files:** `http://localhost:4000/uploads/<file>` (the `url` field is already absolute)

---

## 1. Response format

### Success
```jsonc
// single object
{ "data": { "id": "cmf...", "code": "FXD-2612-0007", ... } }

// paginated list
{
  "data": [ ... ],
  "meta": { "page": 2, "limit": 10, "total": 150, "totalPages": 15 }
}
```
`204 No Content` → no body (logout, delete, change password).

### Error
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted data is invalid",
    "details": [
      { "field": "title", "message": "Title must be at least 10 characters" },
      { "field": "categoryId", "message": "Category is required" }
    ]
  }
}
```

| HTTP | `error.code` | What the frontend should do |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Map `details[].field` → `form.setError(field, { message })`. If no field matches, show `message` as a form-level alert. |
| 401 | `TOKEN_EXPIRED` | Refresh the token automatically, then retry the request (see §3) |
| 401 | `UNAUTHORIZED` | Force logout → `/login` |
| 401 | `INVALID_CREDENTIALS` | (login only) alert "Incorrect email or password" |
| 403 | `FORBIDDEN` | Toast `message`, or an "Access denied" page when it happens while loading a page |
| 404 | `NOT_FOUND` | `notFound()` / empty state |
| 409 | `CONFLICT` | Usually has `details` → field error; otherwise toast `message` |
| 413 / 415 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` | Error on the specific file item in the uploader |
| 422 | `INVALID_STATUS_TRANSITION` | Toast `message` + refetch the ticket detail (the data may have changed) |
| 503 | `SERVICE_UNAVAILABLE` | Automatic retry (React Query `retry`), then error state |
| 500 | `INTERNAL_ERROR` | Generic error state + "Try again" button |

> `message` is already written in plain English and safe to show to users.

Create a helper:
```ts
// lib/api-error.ts
export function getApiError(err: unknown): { code: string; message: string; details?: { field: string; message: string }[] } {
  // TODO: if it's an AxiosError and response.data.error exists → return that
  // if it's a network error → { code: "NETWORK_ERROR", message: "Can't reach the server" }
}
```

---

## 2. Authentication flow

```
Browser (Next.js)                         Backend
─────────────────                         ───────
POST /auth/login {email,password}  ──►
                                   ◄──   200 { accessToken (15m), refreshToken (7d), expiresIn, user }
store both tokens in cookies

GET /tickets  Authorization: Bearer <access> ──►
                                   ◄──   200 data

... 15 minutes later ...
GET /tickets                       ──►
                                   ◄──   401 { code: TOKEN_EXPIRED }
POST /auth/refresh {refreshToken}  ──►
                                   ◄──   200 { NEW accessToken, NEW refreshToken }   ← old one is revoked!
store the new tokens, retry GET /tickets ──►
                                   ◄──   200 data
```

⚠️ **Refresh token rotation:** a refresh token can only be used **once**. If 3 parallel requests all get `TOKEN_EXPIRED` and each one calls `/auth/refresh`, the 2nd and 3rd calls fail (the token was already revoked) → the user gets logged out. This is a **classic bug** you must prevent.

---

## 3. Axios instance + interceptor (skeleton)

```ts
// lib/api-client.ts
import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from "./auth-cookies";

export const api = axios.create({ baseURL: process.env.NEXT_PUBLIC_API_URL });

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise: Promise<string> | null = null; // ← the key: only one refresh in flight

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<{ error?: { code?: string } }>) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const code = error.response?.data?.error?.code;

    if (error.response?.status === 401 && code === "TOKEN_EXPIRED" && !original._retry) {
      original._retry = true;
      // TODO:
      // 1. if refreshPromise is null → create a promise that calls POST /auth/refresh
      //    (use plain axios, NOT `api`, so it doesn't go through this interceptor again)
      //    store the new tokens → resolve with the new accessToken → finally: refreshPromise = null
      // 2. await refreshPromise
      // 3. set the new Authorization header on `original`, return api(original)
      // 4. if the refresh fails → clearTokens(), redirect to /login, reject
    }
    return Promise.reject(error);
  },
);
```

Cookies (`lib/auth-cookies.ts`) — use `js-cookie`:
- `fd_at` (access token) — `expires` based on `expiresIn`, `sameSite: "lax"`, `secure` in production.
- `fd_rt` (refresh token) — `expires: 7`.
- Also store `fd_role` (non-sensitive) so `proxy.ts` can do a simple role guard.

> This approach (tokens in JS-readable cookies) is common, but vulnerable to XSS. A safer version is described in §7 (bonus).

---

## 4. Route protection — `proxy.ts`

```ts
// src/proxy.ts  (Next.js 16. In Next.js 15 it's middleware.ts & export function middleware)
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/login", "/register"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = req.cookies.has("fd_rt");
  const isPublic = PUBLIC.some((p) => pathname.startsWith(p));

  if (!hasSession && !isPublic) {
    const url = new URL("/login", req.url);
    url.searchParams.set("callbackUrl", pathname + search);
    return NextResponse.redirect(url);
  }
  if (hasSession && isPublic) return NextResponse.redirect(new URL("/dashboard", req.url));
  // TODO: /admin/* is ADMIN-only (read the fd_role cookie) → rewrite to /403
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next|favicon.ico|.*\\..*).*)"] };
```

The proxy guard is only a UX layer. **Real security still lives in the backend** (the API will respond with 403).

---

## 5. React Query — expected patterns

### QueryClient defaults
```ts
new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, err) => count < 2 && isRetryable(err), // don't retry 4xx
      refetchOnWindowFocus: true,
    },
  },
});
```

### List + filters in the URL (nuqs)
```ts
// features/tickets/hooks.ts
const [filters] = useQueryStates({
  page: parseAsInteger.withDefault(1),
  limit: parseAsInteger.withDefault(10),
  search: parseAsString.withDefault(""),
  status: parseAsArrayOf(parseAsStringLiteral(STATUSES)).withDefault([]),
  sortBy: parseAsStringLiteral(SORTS).withDefault("createdAt"),
  sortOrder: parseAsStringLiteral(["asc", "desc"] as const).withDefault("desc"),
});

useQuery({
  queryKey: ticketKeys.list(filters),
  queryFn: () => fetchTickets(filters),   // turn the status array into "OPEN,IN_PROGRESS"
  placeholderData: keepPreviousData,
});
```

### Invalidation matrix
| Mutation | Invalidate |
|---|---|
| Create ticket | `ticketKeys.lists()`, `["dashboard"]` |
| Change status / assign / priority / edit | `ticketKeys.detail(id)` (or `setQueryData` from the response), `ticketKeys.lists()`, `ticketKeys.activities(id)`, `["dashboard"]` |
| Comment | `ticketKeys.comments(id)`, `ticketKeys.activities(id)` (+ optimistic) |
| Attachment | `["tickets", "detail", id, "attachments"]`, `ticketKeys.activities(id)` |
| Rating | `ticketKeys.detail(id)`, `["dashboard"]` |
| Notification read | `["notifications"]` (list & unread-count) |
| Update profile | `["auth", "me"]` |
| Users / categories | `["users"]` / `["categories"]` |

> Tip: ticket mutation endpoints return the latest `TicketDetail` → use `queryClient.setQueryData(ticketKeys.detail(id), res.data)` so the UI updates instantly without an extra request.

---

## 6. Special cases

### Upload with progress
```ts
const form = new FormData();
form.append("file", file);
await api.post(`/tickets/${id}/attachments`, form, {
  onUploadProgress: (e) => setProgress(Math.round((e.loaded / (e.total ?? 1)) * 100)),
});
```
Validate on the client **before** uploading: type (`image/png|jpeg|webp`, `application/pdf`) and size ≤ 5 MB (the rules are also available from `GET /meta/enums`).

### Downloading a CSV that needs a token
```ts
const res = await api.get("/tickets/export", { params, responseType: "blob" });
const name = /filename="(.+)"/.exec(res.headers["content-disposition"] ?? "")?.[1] ?? "tickets.csv";
const url = URL.createObjectURL(res.data);
const a = Object.assign(document.createElement("a"), { href: url, download: name });
a.click(); URL.revokeObjectURL(url);
```

### Dates
All dates from the API are **UTC ISO strings**. Display them in the **user's local timezone**:
```ts
import { format } from "date-fns";
import { enUS } from "date-fns/locale";
format(new Date(iso), "MMM d, yyyy, h:mm a", { locale: enUS }); // Dec 5, 2026, 2:30 PM
```
For the `dateFrom`/`dateTo` filters send the `YYYY-MM-DD` format.

### Multi-value query params
`status` & `priority` are sent as a comma-separated string: `?status=OPEN,IN_PROGRESS` (not `status[]=`). Configure axios' `paramsSerializer` or join them manually.

---

## 7. ⭐ BONUS — BFF (Backend-for-Frontend) with httpOnly cookies

So the tokens **can't be read by JavaScript** (safe from XSS):

1. `app/api/auth/login/route.ts` → call the backend `/auth/login` from the Next.js server, set `httpOnly`, `secure`, `sameSite=lax` cookies, and return only the `user`.
2. `app/api/proxy/[...path]/route.ts` → forward every client request to the backend while attaching `Authorization` from the cookie; handle `TOKEN_EXPIRED` + refresh **on the server**.
3. The client axios instance uses `baseURL: "/api/proxy"` (same-origin, no CORS).
4. Server Components can fetch data directly using the cookie (`cookies()` from `next/headers`) → the detail page can be SSR'd.

Document the trade-off you chose in the frontend README.

---

## 8. Chaos mode (practice loading & error states)

Edit `backend/.env`, then restart the backend:

```bash
SIMULATE_DELAY_MS=1500     # every API request is delayed by 1.5 seconds
SIMULATE_ERROR_RATE=0.2    # 20% of GET requests randomly fail with 503
ACCESS_TOKEN_TTL=30s       # forces frequent token refreshes
```

A good app still shows skeletons, retries automatically, shows error states that can be retried, and never logs the user out on its own.

---

## 9. Seed accounts

Password for every account: **`Password123!`**

| Role | Email | Notes |
|---|---|---|
| ADMIN | `admin@fixdesk.test` | Diana Lee (IT Manager) |
| AGENT | `ben@fixdesk.test`, `sarah@fixdesk.test`, `andre@fixdesk.test`, `yusuf@fixdesk.test` | Ben Carter, Sarah Kim, Andre Silva, Yusuf Rahman |
| REQUESTER | `emily@fixdesk.test`, `marcus@fixdesk.test`, `olivia@fixdesk.test`, `henry@fixdesk.test`, `fiona@fixdesk.test`, `ryan@fixdesk.test`, `nina@fixdesk.test`, `lucas@fixdesk.test`, `grace@fixdesk.test`, `felix@fixdesk.test`, `isabel@fixdesk.test`, `tom@fixdesk.test` | |
| REQUESTER (inactive) | `jake@fixdesk.test` | Login → 403 |

Seed data: 150 tickets spread over the last 60 days, 8 active categories + 1 inactive. Reset any time with `npm run db:reset` (inside the `backend` folder).
