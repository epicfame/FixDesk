# 04 · Design System — "FixDesk UI"

Token files:
| File | Purpose | Used in |
|---|---|---|
| `design/tokens/tokens.json` | Source of truth (W3C DTCG format) | Reference / Figma Tokens Studio |
| `design/tokens/globals.css` | Light & dark CSS variables + Tailwind v4 mapping (`@theme inline`) | `src/app/globals.css` |
| `design/tokens/tokens.ts` | Enum labels & colors (status, priority, SLA, role) + chart colors | `src/lib/design-tokens.ts` |
| `design/mockup/index.html` | Hi-fi mockup of every main screen | Open in a browser |

---

## 1. Design principles

1. **Clarity first, beauty second.** Agents scan dozens of tickets a day — information hierarchy beats decoration.
2. **Status is always visible.** Status, priority, and SLA have consistent colors & icons on every page.
3. **Dense but breathable.** Tables use 52px row height and 14px text; whitespace comes in multiples of 4px.
4. **One primary action per screen.** Only one `primary` button should stand out.
5. **Never rely on color alone.** Status = color **+** dot/icon **+** text (accessible for color-blind users).

---

## 2. Color

### Brand
| Token | Light | Dark | Use for |
|---|---|---|---|
| `primary` | `#2450E0` | `#5C87FA` | Primary buttons, links, active tabs, focus |
| `accent` | `#EEF4FF` | `#1A2547` | Row hover, active menu item, highlights |
| `sidebar` | `#0F1B3D` | `#0A1022` | Sidebar background (navy in both modes) |

### Neutrals & surfaces
| Token | Light | Dark |
|---|---|---|
| `background` (page background) | `#F8FAFC` | `#0B1120` |
| `card` / `popover` | `#FFFFFF` | `#111827` |
| `muted` | `#F1F5F9` | `#1E293B` |
| `muted-foreground` (secondary text) | `#64748B` | `#94A3B8` |
| `border` | `#E2E8F0` | `#1F2A3D` |
| `foreground` (primary text) | `#0F172A` | `#E2E8F0` |

### Feedback
| Token | Color | Example |
|---|---|---|
| `success` / `success-soft` | `#039855` / `#ECFDF3` | Success toast, SLA met |
| `warning` / `warning-soft` | `#DC6803` / `#FFFAEB` | SLA at risk, internal note |
| `destructive` / `danger-soft` | `#D92D20` / `#FEF3F2` | Delete, errors, SLA breached |
| `info` / `info-soft` | `#0086C9` / `#F0F9FF` | Info banners |

### Ticket status
| Status | Label | Badge classes | Dot |
|---|---|---|---|
| OPEN | Open | `bg-status-open-bg text-status-open-fg` | `bg-status-open-dot` (sky blue) |
| IN_PROGRESS | In Progress | `bg-status-in-progress-bg text-status-in-progress-fg` | violet |
| WAITING | Waiting | `bg-status-waiting-bg text-status-waiting-fg` | orange |
| RESOLVED | Resolved | `bg-status-resolved-bg text-status-resolved-fg` | green |
| CLOSED | Closed | `bg-status-closed-bg text-status-closed-fg` | gray |
| CANCELLED | Cancelled | `bg-status-cancelled-bg text-status-cancelled-fg` | red |

### Priority
| Priority | Label | Class | Lucide icon |
|---|---|---|---|
| LOW | Low | `text-priority-low` | `signal-low` |
| MEDIUM | Medium | `text-priority-medium` | `signal-medium` |
| HIGH | High | `text-priority-high` | `signal-high` |
| URGENT | Urgent | `text-priority-urgent` | `siren` |

> All of the mappings above already live in `tokens.ts` (`STATUS_META`, `PRIORITY_META`, `SLA_META`, `ROLE_META`). **Don't redefine them inside components.**

---

## 3. Typography

Fonts: **Plus Jakarta Sans** (a clean, friendly geometric sans with great readability at small sizes) + **JetBrains Mono** for ticket codes.

```tsx
// src/app/layout.tsx
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

| Style | Tailwind | Size / line-height / weight | Use for |
|---|---|---|---|
| Display | `text-3xl font-bold tracking-tight` | 30/36/700 | KPI numbers |
| H1 | `text-2xl font-bold tracking-tight` | 24/32/700 | Page title |
| H2 | `text-xl font-semibold` | 20/28/600 | Section title |
| H3 | `text-base font-semibold` | 16/24/600 | Card title |
| Body | `text-sm` | 14/20/400 | **Default for the whole app** |
| Body large | `text-base` | 16/24/400 | Ticket description, comment body |
| Label | `text-sm font-medium` | 14/20/500 | Form labels, buttons |
| Caption | `text-xs font-medium` | 12/16/500 | Badges, metadata, helper text |
| Overline | `text-[11px] font-semibold uppercase tracking-wider` | 11/16/600 | Sidebar groups, table headers |
| Ticket code | `font-mono text-xs` / `text-sm` | — | `FXD-2612-0007` |

For numbers in tables & KPIs, add the `tabular` class (defined in globals.css) so they align.

---

## 4. Spacing, radius, shadow

- **4px spacing grid.** Card padding `p-5` (20px) / `p-6` (24px). Gap between cards `gap-4` (mobile) / `gap-6` (desktop). Page padding `px-4 md:px-6 lg:px-8`, `py-6`.
- **Radius:** `rounded-sm` 6px (badges), `rounded-md` 8px (inputs, buttons), `rounded-lg` 12px (cards, dropdowns), `rounded-xl` 16px (dialogs), `rounded-full` (avatars, pills).
- **Shadow:** cards `shadow-xs` + border; dropdowns/popovers `shadow-lg`; don't use large shadows on regular cards.

---

## 5. Layout

```
┌──────────┬──────────────────────────────────────────────────────┐
│          │ Header 64px: ☰  Breadcrumb        🔍  🔔  ◐  (Avatar) │
│ Sidebar  ├──────────────────────────────────────────────────────┤
│ 256px    │  Page header: H1 + description        [Primary action]│
│ (72px    │                                                      │
│ collapsed│  Content (max-w 1440px, padding 32px)                │
│ )        │                                                      │
└──────────┴──────────────────────────────────────────────────────┘
```

| Breakpoint | Behavior |
|---|---|
| `< 768px` (mobile) | Sidebar = drawer; table → card list; KPIs 1–2 columns; ticket detail 1 column |
| `768–1023px` (tablet) | Sidebar = drawer; table shown (Requester column hidden); KPIs 2–3 columns |
| `≥ 1024px` (desktop) | Fixed sidebar; KPIs 3 columns (≥1536: 6 columns); ticket detail & create ticket form still 1 column |
| `≥ 1280px` (wide) | Ticket detail & create ticket 2 columns (content + 320px sticky aside) |

---

## 6. Component specs

### Button (shadcn `button` — add a variant)
| Variant | When | Key classes |
|---|---|---|
| `default` (primary) | Main action | `bg-primary text-primary-foreground hover:bg-primary/90` |
| `secondary` | Secondary action | `bg-secondary` |
| `outline` | Neutral action | `border bg-card hover:bg-accent` |
| `ghost` | Icon buttons, tertiary actions | `hover:bg-accent` |
| `destructive` | Permanent delete | `bg-destructive text-white` |
| **`success`** *(add this)* | "Mark as resolved" | `bg-success text-success-foreground hover:bg-success/90` |

Sizes: `sm` h-8 px-3 · `default` h-9 px-4 · `lg` h-10 px-5 · `icon` size-9.
Loading: replace the left icon with `<Loader2 className="animate-spin" />`, set `disabled`, keep the text (e.g. "Saving…").

### StatusBadge
```
 ● In Progress       ← pill: rounded-full, px-2.5 py-0.5, text-xs font-medium,
                        6px dot on the left, gap-1.5
```
Props: `status: TicketStatus`, `size?: "sm" | "md"`.

### PriorityIndicator
16px colored lucide icon + `text-sm` label. For URGENT also add `font-semibold`.

### SlaIndicator
| state | Display |
|---|---|
| ON_TRACK | green `clock` icon · "5h 20m left" |
| AT_RISK | orange `clock-alert` icon · "45m left" (font-semibold) |
| BREACHED | red `alarm-clock-off` icon · "Overdue by 3h 10m" (font-semibold) |
| MET | green `circle-check` icon · "Met" |
| N/A | gray "—" |

Compute the text from `sla.remainingMinutes`; for the live countdown on the detail page, recompute from `sla.dueAt` every 60 seconds (`setInterval` in a `useNow(60_000)` hook).

Duration format: `< 60m` → "45m", `< 24h` → "5h 20m", `≥ 24h` → "2d 4h" (days + hours).

### UserAvatar
Round, 24 / 32 / 40px. Without a photo → 2-letter initials (`Ben Carter` → `BC`) with a color from `avatarColor(name)`. Tooltip with the full name.

### KpiCard
```
┌─────────────────────────────┐
│ [36px icon bg-soft]  Label  │  ← text-sm text-muted-foreground
│                              │
│ 40                           │  ← text-3xl font-bold tabular
│ 10 open · 21 in progress     │  ← text-xs text-muted-foreground
└─────────────────────────────┘
```
Can be a link (hover: border-primary/40, shadow-sm).

### EmptyState
48px lucide icon inside a `bg-muted` circle · title `text-base font-semibold` · description `text-sm text-muted-foreground` max 360px · optional action button. Always centered within its container.

### Form field
- Label above the input (`text-sm font-medium`), red `*` for required fields.
- Gray helper text below; on error it's replaced by red text `text-destructive text-xs` + a red input border.
- Input height 36px (`h-9`), textarea min 120px.

### Dialog
Widths: `sm` 400px (confirmations) · `md` 520px (short forms) · `lg` 720px (long forms). Footer: cancel button (outline) to the left of the action button, right-aligned. On mobile, long-form dialogs may become a bottom `Sheet`.

### Comments
- Public: avatar on the left, name + role badge + time, body inside a `bg-card border rounded-lg` card.
- Internal note: `bg-warning-soft border-warning/30` card, `lock` icon + "Internal note" label.
- Your own comments: optionally add a `border-l-2 border-primary` accent.

---

## 7. Iconography
- Library: **lucide-react** only. Sizes 16px (inline), 20px (menus, icon buttons), 24px (large card headers).
- Default stroke (2). Color follows `currentColor`.
- Category icons: the `category.icon` field (kebab-case) → map to a lucide component. Build a static map (don't import the whole library):
  ```ts
  import { Monitor, AppWindow, Wifi, KeyRound, Printer, Mail, Database, PackagePlus, Tag, type LucideIcon } from "lucide-react";
  export const CATEGORY_ICONS: Record<string, LucideIcon> = {
    monitor: Monitor, "app-window": AppWindow, wifi: Wifi, "key-round": KeyRound,
    printer: Printer, mail: Mail, database: Database, "package-plus": PackagePlus, tag: Tag,
  };
  ```

---

## 8. Motion
| Duration | Use for |
|---|---|
| 150ms | Color hover, focus ring |
| 200ms | Dropdowns, popovers, tooltips |
| 300ms | Dialogs, sheets, sidebar collapse |

Easing `cubic-bezier(0.2, 0, 0, 1)` (`ease-standard`). Respect `prefers-reduced-motion` (`motion-safe:` / `motion-reduce:`).

---

## 9. UX writing (microcopy)

Write in **friendly, concise English**: address the user as "you", use active voice, and **sentence case** for buttons and headings ("Create ticket", not "Create Ticket"). Say what happened and what to do next — no jargon or raw error codes.

| Situation | ✅ Write | ❌ Don't |
|---|---|---|
| Create button | "Create ticket" | "Submit", "Send Data" |
| Saved | "Changes saved" | "Data successfully updated to the database" |
| Generic error | "Couldn't load tickets. Try again?" | "Error 500 Internal Server Error" |
| Empty state | "No tickets yet. Having an IT issue? Report it here." | "No data" |
| Delete confirmation | "Delete ticket FXD-2612-0007? This can't be undone." | "Are you sure?" |
| Offline / 503 | "The server is busy. Retrying automatically…" | "Network Error" |
| Validation | "Title must be at least 10 characters" | "Invalid input" |

### Data formats
Dates are shown in the **user's local timezone** with the `en-US` locale.

| Data | date-fns format | Example |
|---|---|---|
| Full date | `MMM d, yyyy, h:mm a` | Dec 5, 2026, 2:30 PM |
| Short date | `MMM d` | Dec 5 |
| Relative | `formatDistanceToNow(date, { addSuffix: true })` | 3 hours ago |
| Today (header) | `EEEE, MMMM d, yyyy` | Saturday, December 5, 2026 |
| Decimals | `Intl.NumberFormat("en-US")` | 20.2 · 84.4% |
| File size | KB/MB, 1 decimal | 245 KB · 1.2 MB |

```ts
import { format } from "date-fns";
import { enUS } from "date-fns/locale";
// API dates are UTC ISO strings; new Date() converts them to the browser's local timezone
format(new Date(iso), "MMM d, yyyy, h:mm a", { locale: enUS });
```

---

## 10. Accessibility checklist
- [ ] Visible focus ring on every interactive element (`focus-visible:ring-2 ring-ring`).
- [ ] Icon buttons have an `aria-label` (e.g. "Open notifications").
- [ ] Status badges contain text, not just color.
- [ ] Dialogs move focus & close with Esc (Radix default).
- [ ] Star rating is selectable with the left/right arrow keys (use `RadioGroup`).
- [ ] Tables: `<th scope="col">` headers, sort buttons have `aria-sort`.
- [ ] Text contrast at least 4.5:1 (the tokens already pass; don't reduce text opacity below 60%).
