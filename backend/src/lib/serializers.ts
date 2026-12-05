import type {
  Attachment,
  Category,
  Comment,
  Notification,
  Ticket,
  TicketActivity,
  User,
} from "@prisma/client";
import { env } from "../config/env.js";
import {
  ACTIVE_STATUSES,
  REQUESTER_TRANSITIONS,
  SLA_HOURS,
  STATUS_TRANSITIONS,
  type Role,
  type TicketPriority,
  type TicketStatus,
} from "./constants.js";

export function userPublic(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    department: u.department,
    phone: u.phone,
    avatarUrl: u.avatarUrl,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export function userSummary(u: Pick<User, "id" | "name" | "email" | "role" | "avatarUrl">) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, avatarUrl: u.avatarUrl };
}

export function categoryPublic(c: Category) {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    color: c.color,
    icon: c.icon,
    isActive: c.isActive,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export function categorySummary(c: Pick<Category, "id" | "name" | "slug" | "color" | "icon">) {
  return { id: c.id, name: c.name, slug: c.slug, color: c.color, icon: c.icon };
}

/** Pre-computed SLA info so the frontend only has to render it */
export function slaInfo(t: Pick<Ticket, "status" | "dueAt" | "resolvedAt" | "priority">) {
  const now = new Date();
  const active = ACTIVE_STATUSES.includes(t.status as TicketStatus);
  const reference = active ? now : (t.resolvedAt ?? now);
  const remainingMinutes = Math.round((t.dueAt.getTime() - reference.getTime()) / 60000);
  const isBreached = remainingMinutes < 0;
  const totalMinutes = SLA_HOURS[t.priority as TicketPriority] * 60;
  let state: "ON_TRACK" | "AT_RISK" | "BREACHED" | "MET" | "N/A";
  if (t.status === "CANCELLED") state = "N/A";
  else if (!active) state = isBreached ? "BREACHED" : "MET";
  else if (isBreached) state = "BREACHED";
  else if (remainingMinutes <= totalMinutes * 0.25) state = "AT_RISK";
  else state = "ON_TRACK";
  return { dueAt: t.dueAt, remainingMinutes, isBreached, state };
}

export function allowedTransitions(
  t: Pick<Ticket, "status" | "requesterId">,
  viewer: { id: string; role: Role },
): TicketStatus[] {
  const status = t.status as TicketStatus;
  if (viewer.role === "REQUESTER") {
    if (t.requesterId !== viewer.id) return [];
    return REQUESTER_TRANSITIONS[status] ?? [];
  }
  return STATUS_TRANSITIONS[status];
}

type TicketWithRelations = Ticket & {
  category: Category;
  requester: User;
  assignee: User | null;
  _count?: { comments?: number; attachments?: number };
};

export function ticketListItem(t: TicketWithRelations) {
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    status: t.status,
    priority: t.priority,
    category: categorySummary(t.category),
    requester: userSummary(t.requester),
    assignee: t.assignee ? userSummary(t.assignee) : null,
    sla: slaInfo(t),
    commentCount: t._count?.comments ?? 0,
    attachmentCount: t._count?.attachments ?? 0,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

export function ticketDetail(t: TicketWithRelations, viewer: { id: string; role: Role }) {
  return {
    ...ticketListItem(t),
    description: t.description,
    firstResponseAt: t.firstResponseAt,
    resolvedAt: t.resolvedAt,
    closedAt: t.closedAt,
    rating: t.rating,
    ratingComment: t.ratingComment,
    permissions: ticketPermissions(t, viewer),
    allowedTransitions: allowedTransitions(t, viewer),
  };
}

export function ticketPermissions(
  t: Pick<Ticket, "status" | "requesterId" | "rating">,
  viewer: { id: string; role: Role },
) {
  const isOwner = t.requesterId === viewer.id;
  const isStaff = viewer.role !== "REQUESTER";
  const finished = t.status === "CLOSED" || t.status === "CANCELLED";
  return {
    canEdit: isStaff ? !finished : isOwner && t.status === "OPEN",
    canAssign: isStaff && !finished,
    canChangePriority: isStaff && !finished,
    canComment: !finished && (isStaff || isOwner),
    canAddInternalNote: isStaff && !finished,
    canUploadAttachment: !finished && (isStaff || isOwner),
    canRate:
      isOwner && (t.status === "RESOLVED" || t.status === "CLOSED") && t.rating === null,
    canDelete: viewer.role === "ADMIN",
  };
}

export function commentPublic(c: Comment & { author: User }) {
  return {
    id: c.id,
    ticketId: c.ticketId,
    body: c.body,
    isInternal: c.isInternal,
    author: userSummary(c.author),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export function attachmentPublic(a: Attachment & { uploader: User }) {
  return {
    id: a.id,
    ticketId: a.ticketId,
    fileName: a.fileName,
    mimeType: a.mimeType,
    size: a.size,
    url: `${env.baseUrl}/uploads/${a.storedName}`,
    uploader: userSummary(a.uploader),
    createdAt: a.createdAt,
  };
}

export function activityPublic(a: TicketActivity & { actor: User }) {
  return {
    id: a.id,
    ticketId: a.ticketId,
    type: a.type,
    fromValue: a.fromValue,
    toValue: a.toValue,
    note: a.note,
    actor: userSummary(a.actor),
    createdAt: a.createdAt,
  };
}

export function notificationPublic(n: Notification & { ticket?: Ticket | null }) {
  return {
    id: n.id,
    type: n.type,
    title: n.title,
    message: n.message,
    isRead: n.isRead,
    ticket: n.ticket ? { id: n.ticket.id, code: n.ticket.code, title: n.ticket.title } : null,
    createdAt: n.createdAt,
  };
}
