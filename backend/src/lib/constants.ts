export const ROLES = ["ADMIN", "AGENT", "REQUESTER"] as const;
export type Role = (typeof ROLES)[number];

export const TICKET_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "WAITING",
  "RESOLVED",
  "CLOSED",
  "CANCELLED",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

/** Resolution SLA (hours) per priority */
export const SLA_HOURS: Record<TicketPriority, number> = {
  URGENT: 4,
  HIGH: 8,
  MEDIUM: 24,
  LOW: 72,
};

/** Priority weight, used for sorting */
export const PRIORITY_WEIGHT: Record<TicketPriority, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  URGENT: 4,
};

/** Statuses considered "active" (not finished yet) */
export const ACTIVE_STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "WAITING"];

/**
 * Ticket status flow (state machine).
 * key = current status, value = allowed target statuses
 */
export const STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["WAITING", "RESOLVED"],
  WAITING: ["IN_PROGRESS", "RESOLVED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: [],
  CANCELLED: [],
};

/** Transitions a REQUESTER (ticket owner) may perform */
export const REQUESTER_TRANSITIONS: Partial<Record<TicketStatus, TicketStatus[]>> = {
  OPEN: ["CANCELLED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
};

export const ACTIVITY_TYPES = [
  "CREATED",
  "UPDATED",
  "STATUS_CHANGED",
  "PRIORITY_CHANGED",
  "ASSIGNED",
  "COMMENTED",
  "ATTACHMENT_ADDED",
  "RATED",
] as const;

export const NOTIFICATION_TYPES = [
  "TICKET_CREATED",
  "TICKET_ASSIGNED",
  "STATUS_CHANGED",
  "NEW_COMMENT",
  "SLA_WARNING",
] as const;

export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const UPLOAD_ALLOWED_MIME = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
];
