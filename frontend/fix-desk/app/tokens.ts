/**
 * FixDesk Design Tokens — TypeScript version.
 * Copy to `src/lib/design-tokens.ts`.
 *
 * Used for:
 *  - mapping API enums → human-readable labels + Tailwind classes (badges)
 *  - raw colors for Recharts (Recharts can't read Tailwind classes)
 *
 * RULE: never hard-code status colors/labels in components. Always take them from here.
 */

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "WAITING" | "RESOLVED" | "CLOSED" | "CANCELLED";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type SlaState = "ON_TRACK" | "AT_RISK" | "BREACHED" | "MET" | "N/A";
export type Role = "ADMIN" | "AGENT" | "REQUESTER";

export const STATUS_META: Record<
  TicketStatus,
  { label: string; description: string; badgeClass: string; dotClass: string; chartColor: string }
> = {
  OPEN: {
    label: "Open",
    description: "New ticket, not picked up yet",
    badgeClass: "bg-status-open-bg text-status-open-fg",
    dotClass: "bg-status-open-dot",
    chartColor: "#0BA5EC",
  },
  IN_PROGRESS: {
    label: "In Progress",
    description: "Being handled by an agent",
    badgeClass: "bg-status-in-progress-bg text-status-in-progress-fg",
    dotClass: "bg-status-in-progress-dot",
    chartColor: "#7A5AF8",
  },
  WAITING: {
    label: "Waiting",
    description: "Waiting on the requester / a third party",
    badgeClass: "bg-status-waiting-bg text-status-waiting-fg",
    dotClass: "bg-status-waiting-dot",
    chartColor: "#F79009",
  },
  RESOLVED: {
    label: "Resolved",
    description: "Fixed, waiting for the requester to confirm",
    badgeClass: "bg-status-resolved-bg text-status-resolved-fg",
    dotClass: "bg-status-resolved-dot",
    chartColor: "#12B76A",
  },
  CLOSED: {
    label: "Closed",
    description: "Confirmed as done",
    badgeClass: "bg-status-closed-bg text-status-closed-fg",
    dotClass: "bg-status-closed-dot",
    chartColor: "#94A3B8",
  },
  CANCELLED: {
    label: "Cancelled",
    description: "Cancelled by the requester",
    badgeClass: "bg-status-cancelled-bg text-status-cancelled-fg",
    dotClass: "bg-status-cancelled-dot",
    chartColor: "#F04438",
  },
};

export const PRIORITY_META: Record<
  TicketPriority,
  { label: string; slaHours: number; textClass: string; icon: string; chartColor: string }
> = {
  LOW: { label: "Low", slaHours: 72, textClass: "text-priority-low", icon: "signal-low", chartColor: "#94A3B8" },
  MEDIUM: { label: "Medium", slaHours: 24, textClass: "text-priority-medium", icon: "signal-medium", chartColor: "#0BA5EC" },
  HIGH: { label: "High", slaHours: 8, textClass: "text-priority-high", icon: "signal-high", chartColor: "#F79009" },
  URGENT: { label: "Urgent", slaHours: 4, textClass: "text-priority-urgent", icon: "siren", chartColor: "#D92D20" },
};

export const SLA_META: Record<SlaState, { label: string; textClass: string; icon: string }> = {
  ON_TRACK: { label: "On track", textClass: "text-sla-on-track", icon: "clock" },
  AT_RISK: { label: "At risk", textClass: "text-sla-at-risk", icon: "clock-alert" },
  BREACHED: { label: "Breached", textClass: "text-sla-breached", icon: "alarm-clock-off" },
  MET: { label: "Met", textClass: "text-sla-met", icon: "circle-check" },
  "N/A": { label: "—", textClass: "text-sla-na", icon: "minus" },
};

export const ROLE_META: Record<Role, { label: string; badgeClass: string }> = {
  ADMIN: { label: "Admin", badgeClass: "bg-accent text-accent-foreground" },
  AGENT: { label: "IT Agent", badgeClass: "bg-status-in-progress-bg text-status-in-progress-fg" },
  REQUESTER: { label: "Employee", badgeClass: "bg-muted text-muted-foreground" },
};

/** General chart colors (kept in sync with --chart-1..5) */
export const CHART_COLORS = ["#2450E0", "#12B76A", "#F79009", "#7A5AF8", "#0BA5EC"] as const;

/** Initials avatar palette — picked by name hash so it stays consistent */
export const AVATAR_COLORS = [
  { bg: "#DCE7FF", fg: "#1D3FBA" },
  { bg: "#D1FADF", fg: "#027A48" },
  { bg: "#FEF0C7", fg: "#B54708" },
  { bg: "#EBE9FE", fg: "#5925DC" },
  { bg: "#E0F2FE", fg: "#026AA2" },
  { bg: "#FEE4E2", fg: "#B42318" },
] as const;

export function avatarColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
