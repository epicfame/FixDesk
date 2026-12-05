import { Router, type Request } from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import {
  HttpError,
  forbidden,
  notFound,
  pageMeta,
  paginate,
  paginationQuery,
  param,
  parse,
  boolQuery,
  csvEnum,
} from "../lib/http.js";
import {
  ACTIVE_STATUSES,
  PRIORITY_WEIGHT,
  SLA_HOURS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  UPLOAD_ALLOWED_MIME,
  UPLOAD_MAX_BYTES,
  type TicketPriority,
  type TicketStatus,
} from "../lib/constants.js";
import {
  activityPublic,
  allowedTransitions,
  attachmentPublic,
  commentPublic,
  ticketDetail,
  ticketListItem,
  ticketPermissions,
} from "../lib/serializers.js";
import { notify, staffIds } from "../lib/notify.js";
import { currentUser, requireAuth, requireRole, type AuthUser } from "../middleware/auth.js";

export const ticketsRouter = Router();
ticketsRouter.use(requireAuth);

const ticketInclude = {
  category: true,
  requester: true,
  assignee: true,
  _count: { select: { comments: true, attachments: true } },
} satisfies Prisma.TicketInclude;

const STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  WAITING: "Waiting",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
};

const isStaff = (u: AuthUser) => u.role === "ADMIN" || u.role === "AGENT";

async function loadTicket(id: string, viewer: AuthUser) {
  const ticket = await prisma.ticket.findUnique({ where: { id }, include: ticketInclude });
  if (!ticket) throw notFound("Ticket");
  if (!isStaff(viewer) && ticket.requesterId !== viewer.id) {
    throw forbidden("You don't have access to this ticket");
  }
  return ticket;
}

function dueAtFor(createdAt: Date, priority: TicketPriority) {
  return new Date(createdAt.getTime() + SLA_HOURS[priority] * 3600_000);
}

async function nextTicketCode() {
  const now = new Date();
  const prefix = `FXD-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}-`;
  const last = await prisma.ticket.findFirst({
    where: { code: { startsWith: prefix } },
    orderBy: { code: "desc" },
    select: { code: true },
  });
  const seq = last ? Number(last.code.slice(prefix.length)) + 1 : 1;
  return prefix + String(seq).padStart(4, "0");
}

// ---------------------------------------------------------------- LIST
const listQuery = paginationQuery.extend({
  search: z.string().trim().max(100).optional(),
  status: csvEnum(TICKET_STATUSES).optional(),
  priority: csvEnum(TICKET_PRIORITIES).optional(),
  categoryId: z.string().optional(),
  assigneeId: z.string().optional(), // id | "me" | "unassigned"
  requesterId: z.string().optional(),
  overdue: boolQuery.optional(),
  dateFrom: z.string().date("Date format must be YYYY-MM-DD").optional(),
  dateTo: z.string().date("Date format must be YYYY-MM-DD").optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "dueAt", "priority", "code", "title"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

function buildWhere(q: z.infer<typeof listQuery>, viewer: AuthUser): Prisma.TicketWhereInput {
  const and: Prisma.TicketWhereInput[] = [];
  if (!isStaff(viewer)) and.push({ requesterId: viewer.id });
  else if (q.requesterId) and.push({ requesterId: q.requesterId });
  if (q.status) and.push({ status: { in: q.status } });
  if (q.priority) and.push({ priority: { in: q.priority } });
  if (q.categoryId) and.push({ categoryId: q.categoryId });
  if (q.assigneeId === "me") and.push({ assigneeId: viewer.id });
  else if (q.assigneeId === "unassigned") and.push({ assigneeId: null });
  else if (q.assigneeId) and.push({ assigneeId: q.assigneeId });
  if (q.overdue) and.push({ status: { in: ACTIVE_STATUSES }, dueAt: { lt: new Date() } });
  if (q.dateFrom) and.push({ createdAt: { gte: new Date(`${q.dateFrom}T00:00:00`) } });
  if (q.dateTo) and.push({ createdAt: { lte: new Date(`${q.dateTo}T23:59:59.999`) } });
  if (q.search) {
    and.push({
      OR: [
        { code: { contains: q.search } },
        { title: { contains: q.search } },
        { description: { contains: q.search } },
      ],
    });
  }
  return { AND: and };
}

function buildOrder(q: z.infer<typeof listQuery>): Prisma.TicketOrderByWithRelationInput[] {
  const field = q.sortBy === "priority" ? "priorityRank" : q.sortBy;
  return [{ [field]: q.sortOrder }, { createdAt: "desc" }];
}

ticketsRouter.get("/", async (req, res) => {
  const viewer = currentUser(req);
  const q = parse(listQuery, req.query);
  const where = buildWhere(q, viewer);
  const [total, rows] = await Promise.all([
    prisma.ticket.count({ where }),
    prisma.ticket.findMany({
      where,
      include: ticketInclude,
      orderBy: buildOrder(q),
      ...paginate(q.page, q.limit),
    }),
  ]);
  res.json({ data: rows.map(ticketListItem), meta: pageMeta(q.page, q.limit, total) });
});

// ---------------------------------------------------------------- EXPORT CSV
ticketsRouter.get("/export", async (req, res) => {
  const viewer = currentUser(req);
  const q = parse(listQuery, req.query);
  const rows = await prisma.ticket.findMany({
    where: buildWhere(q, viewer),
    include: ticketInclude,
    orderBy: buildOrder(q),
    take: 5000,
  });
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ["Code", "Title", "Status", "Priority", "Category", "Requester", "Assignee", "Created", "SLA due", "Resolved", "Rating"];
  const lines = rows.map((t) =>
    [t.code, t.title, t.status, t.priority, t.category.name, t.requester.name, t.assignee?.name, t.createdAt, t.dueAt, t.resolvedAt, t.rating]
      .map(esc)
      .join(","),
  );
  const fileName = `fixdesk-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.send("﻿" + [header.join(","), ...lines].join("\n"));
});

// ---------------------------------------------------------------- CREATE
const createSchema = z.object({
  title: z.string().trim().min(10, "Title must be at least 10 characters").max(120, "Title must be at most 120 characters"),
  description: z.string().trim().min(20, "Description must be at least 20 characters").max(5000),
  categoryId: z.string().min(1, "Please choose a category"),
  priority: z.enum(TICKET_PRIORITIES).default("MEDIUM"),
});

ticketsRouter.post("/", async (req, res) => {
  const viewer = currentUser(req);
  const body = parse(createSchema, req.body);
  const category = await prisma.category.findUnique({ where: { id: body.categoryId } });
  if (!category || !category.isActive) {
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid category", [
      { field: "categoryId", message: "Category not found or inactive" },
    ]);
  }
  const now = new Date();
  const ticket = await prisma.ticket.create({
    data: {
      code: await nextTicketCode(),
      title: body.title,
      description: body.description,
      priority: body.priority,
      priorityRank: PRIORITY_WEIGHT[body.priority],
      categoryId: body.categoryId,
      requesterId: viewer.id,
      dueAt: dueAtFor(now, body.priority),
      createdAt: now,
      activities: { create: { actorId: viewer.id, type: "CREATED", toValue: "OPEN" } },
    },
    include: ticketInclude,
  });
  await notify(await staffIds(), viewer.id, {
    type: "TICKET_CREATED",
    title: "New ticket submitted",
    message: `${viewer.name} created ticket ${ticket.code}: ${ticket.title}`,
    ticketId: ticket.id,
  });
  res.status(201).json({ data: ticketDetail(ticket, viewer) });
});

// ---------------------------------------------------------------- DETAIL
ticketsRouter.get("/:id", async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  if (!isStaff(viewer)) {
    // requesters must not see internal notes in the count
    ticket._count.comments = await prisma.comment.count({
      where: { ticketId: ticket.id, isInternal: false },
    });
  }
  res.json({ data: ticketDetail(ticket, viewer) });
});

// ---------------------------------------------------------------- UPDATE
const updateSchema = createSchema
  .extend({ priority: z.enum(TICKET_PRIORITIES) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "No fields to update" });

ticketsRouter.patch("/:id", async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  const body = parse(updateSchema, req.body);
  const perms = ticketPermissions(ticket, viewer);
  if (!perms.canEdit) {
    throw forbidden(
      isStaff(viewer)
        ? "Closed or cancelled tickets can't be edited"
        : "You can only edit a ticket while it is still OPEN",
    );
  }
  if (body.priority && body.priority !== ticket.priority && !perms.canChangePriority) {
    throw forbidden("Only agents/admins can change the priority after a ticket is created");
  }
  if (body.categoryId) {
    const cat = await prisma.category.findUnique({ where: { id: body.categoryId } });
    if (!cat || !cat.isActive) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid category", [
        { field: "categoryId", message: "Category not found or inactive" },
      ]);
    }
  }
  const data: Prisma.TicketUpdateInput = {
    ...(body.title && { title: body.title }),
    ...(body.description && { description: body.description }),
    ...(body.categoryId && { category: { connect: { id: body.categoryId } } }),
  };
  const activities: Prisma.TicketActivityCreateManyTicketInput[] = [];
  if (body.priority && body.priority !== ticket.priority) {
    data.priority = body.priority;
    data.priorityRank = PRIORITY_WEIGHT[body.priority];
    data.dueAt = dueAtFor(ticket.createdAt, body.priority);
    activities.push({
      actorId: viewer.id,
      type: "PRIORITY_CHANGED",
      fromValue: ticket.priority,
      toValue: body.priority,
    });
  }
  if (body.title || body.description || body.categoryId) {
    activities.push({ actorId: viewer.id, type: "UPDATED" });
  }
  if (activities.length) data.activities = { createMany: { data: activities } };
  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data,
    include: ticketInclude,
  });
  res.json({ data: ticketDetail(updated, viewer) });
});

// ---------------------------------------------------------------- STATUS
const statusSchema = z
  .object({
    status: z.enum(TICKET_STATUSES),
    note: z.string().trim().max(1000).optional(),
  })
  .superRefine((v, ctx) => {
    if (["WAITING", "RESOLVED", "CANCELLED"].includes(v.status) && (!v.note || v.note.length < 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["note"],
        message: "A note (min. 5 characters) is required for WAITING, RESOLVED, or CANCELLED",
      });
    }
  });

ticketsRouter.patch("/:id/status", async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  const body = parse(statusSchema, req.body);
  const allowed = allowedTransitions(ticket, viewer);
  if (!allowed.includes(body.status)) {
    throw new HttpError(
      422,
      "INVALID_STATUS_TRANSITION",
      `Can't change status from ${ticket.status} to ${body.status}. Allowed: ${allowed.join(", ") || "none"}`,
    );
  }
  const now = new Date();
  const data: Prisma.TicketUpdateInput = { status: body.status };
  if (body.status === "IN_PROGRESS") {
    if (!ticket.firstResponseAt && isStaff(viewer)) data.firstResponseAt = now;
    if (!ticket.assigneeId && isStaff(viewer)) data.assignee = { connect: { id: viewer.id } };
    if (ticket.status === "RESOLVED") data.resolvedAt = null; // reopen
  }
  if (body.status === "RESOLVED") data.resolvedAt = now;
  if (body.status === "CLOSED") {
    data.closedAt = now;
    if (!ticket.resolvedAt) data.resolvedAt = now;
  }
  data.activities = {
    create: {
      actorId: viewer.id,
      type: "STATUS_CHANGED",
      fromValue: ticket.status,
      toValue: body.status,
      note: body.note,
    },
  };
  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data,
    include: ticketInclude,
  });
  await notify([ticket.requesterId, updated.assigneeId], viewer.id, {
    type: "STATUS_CHANGED",
    title: `${ticket.code} status changed`,
    message: `${viewer.name} changed the status to ${STATUS_LABEL[body.status]}${body.note ? `: "${body.note}"` : ""}`,
    ticketId: ticket.id,
  });
  res.json({ data: ticketDetail(updated, viewer) });
});

// ---------------------------------------------------------------- ASSIGN
const assignSchema = z.object({ assigneeId: z.string().min(1).nullable() });

ticketsRouter.patch("/:id/assign", requireRole("ADMIN", "AGENT"), async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  const { assigneeId } = parse(assignSchema, req.body);
  if (!ticketPermissions(ticket, viewer).canAssign) {
    throw forbidden("Closed or cancelled tickets can't be assigned");
  }
  let assigneeName: string | null = null;
  if (assigneeId) {
    const agent = await prisma.user.findUnique({ where: { id: assigneeId } });
    if (!agent || !agent.isActive || agent.role === "REQUESTER") {
      throw new HttpError(400, "VALIDATION_ERROR", "Assignee must be an active agent or admin", [
        { field: "assigneeId", message: "Assignee must be an active agent or admin" },
      ]);
    }
    assigneeName = agent.name;
  }
  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data: {
      assignee: assigneeId ? { connect: { id: assigneeId } } : { disconnect: true },
      activities: {
        create: {
          actorId: viewer.id,
          type: "ASSIGNED",
          fromValue: ticket.assignee?.name ?? null,
          toValue: assigneeName,
        },
      },
    },
    include: ticketInclude,
  });
  if (assigneeId) {
    await notify([assigneeId], viewer.id, {
      type: "TICKET_ASSIGNED",
      title: "A ticket was assigned to you",
      message: `${viewer.name} assigned ${ticket.code} to you: ${ticket.title}`,
      ticketId: ticket.id,
    });
  }
  res.json({ data: ticketDetail(updated, viewer) });
});

// ---------------------------------------------------------------- RATING
const ratingSchema = z.object({
  rating: z.number().int().min(1, "Rating must be between 1 and 5").max(5, "Rating must be between 1 and 5"),
  comment: z.string().trim().max(500).optional(),
});

ticketsRouter.post("/:id/rating", async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  const body = parse(ratingSchema, req.body);
  if (!ticketPermissions(ticket, viewer).canRate) {
    throw forbidden("Only the requester can rate, once, after the ticket is RESOLVED/CLOSED");
  }
  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data: {
      rating: body.rating,
      ratingComment: body.comment,
      activities: { create: { actorId: viewer.id, type: "RATED", toValue: String(body.rating) } },
    },
    include: ticketInclude,
  });
  res.json({ data: ticketDetail(updated, viewer) });
});

// ---------------------------------------------------------------- DELETE
ticketsRouter.delete("/:id", requireRole("ADMIN"), async (req, res) => {
  const id = param(req, "id");
  const ticket = await prisma.ticket.findUnique({ where: { id }, include: { attachments: true } });
  if (!ticket) throw notFound("Ticket");
  await prisma.ticket.delete({ where: { id } });
  for (const a of ticket.attachments) {
    fs.rm(path.join(UPLOAD_DIR, a.storedName), { force: true }, () => {});
  }
  res.status(204).end();
});

// ---------------------------------------------------------------- COMMENTS
ticketsRouter.get("/:id/comments", async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  const rows = await prisma.comment.findMany({
    where: { ticketId: ticket.id, ...(!isStaff(viewer) && { isInternal: false }) },
    include: { author: true },
    orderBy: { createdAt: "asc" },
  });
  res.json({ data: rows.map(commentPublic) });
});

const commentSchema = z.object({
  body: z.string().trim().min(1, "Comment can't be empty").max(3000),
  isInternal: z.boolean().default(false),
});

ticketsRouter.post("/:id/comments", async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  const body = parse(commentSchema, req.body);
  const perms = ticketPermissions(ticket, viewer);
  if (!perms.canComment) throw forbidden("This ticket is closed; you can't add comments");
  if (body.isInternal && !perms.canAddInternalNote) {
    throw forbidden("Only agents/admins can add internal notes");
  }
  const [comment] = await prisma.$transaction([
    prisma.comment.create({
      data: { ticketId: ticket.id, authorId: viewer.id, body: body.body, isInternal: body.isInternal },
      include: { author: true },
    }),
    prisma.ticketActivity.create({
      data: {
        ticketId: ticket.id,
        actorId: viewer.id,
        type: "COMMENTED",
        note: body.isInternal ? "internal" : null,
      },
    }),
    prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        updatedAt: new Date(),
        ...(isStaff(viewer) && !body.isInternal && !ticket.firstResponseAt && { firstResponseAt: new Date() }),
      },
    }),
  ]);
  const recipients = body.isInternal
    ? [ticket.assigneeId]
    : [ticket.requesterId, ticket.assigneeId];
  await notify(recipients, viewer.id, {
    type: "NEW_COMMENT",
    title: `New comment on ${ticket.code}`,
    message: `${viewer.name}: ${body.body.slice(0, 80)}${body.body.length > 80 ? "…" : ""}`,
    ticketId: ticket.id,
  });
  res.status(201).json({ data: commentPublic(comment) });
});

// ---------------------------------------------------------------- ACTIVITIES
ticketsRouter.get("/:id/activities", async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  const rows = await prisma.ticketActivity.findMany({
    where: {
      ticketId: ticket.id,
      ...(!isStaff(viewer) && { NOT: { type: "COMMENTED", note: "internal" } }),
    },
    include: { actor: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({ data: rows.map(activityPublic) });
});

// ---------------------------------------------------------------- ATTACHMENTS
export const UPLOAD_DIR = path.resolve("uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) =>
      cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: UPLOAD_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!UPLOAD_ALLOWED_MIME.includes(file.mimetype)) {
      cb(
        new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "File must be PNG, JPG, WEBP, or PDF", [
          { field: "file", message: "Unsupported file type" },
        ]),
      );
      return;
    }
    cb(null, true);
  },
});

ticketsRouter.get("/:id/attachments", async (req, res) => {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  const rows = await prisma.attachment.findMany({
    where: { ticketId: ticket.id },
    include: { uploader: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({ data: rows.map(attachmentPublic) });
});

async function checkUploadAccess(req: Request) {
  const viewer = currentUser(req);
  const ticket = await loadTicket(param(req, "id"), viewer);
  if (!ticketPermissions(ticket, viewer).canUploadAttachment) {
    throw forbidden("You can't add attachments to this ticket");
  }
  return { viewer, ticket };
}

ticketsRouter.post(
  "/:id/attachments",
  async (req, _res, next) => {
    await checkUploadAccess(req);
    next();
  },
  upload.single("file"),
  async (req, res) => {
    const viewer = currentUser(req);
    if (!req.file) {
      throw new HttpError(400, "VALIDATION_ERROR", "A file is required (field: file)", [
        { field: "file", message: "A file is required" },
      ]);
    }
    const ticketId = param(req, "id");
    const [attachment] = await prisma.$transaction([
      prisma.attachment.create({
        data: {
          ticketId,
          uploaderId: viewer.id,
          fileName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          size: req.file.size,
        },
        include: { uploader: true },
      }),
      prisma.ticketActivity.create({
        data: { ticketId, actorId: viewer.id, type: "ATTACHMENT_ADDED", toValue: req.file.originalname },
      }),
    ]);
    res.status(201).json({ data: attachmentPublic(attachment) });
  },
);

// Delete attachment: /api/v1/attachments/:id  (mounted in app.ts)
export const attachmentsRouter = Router();
attachmentsRouter.use(requireAuth);
attachmentsRouter.delete("/:id", async (req, res) => {
  const viewer = currentUser(req);
  const att = await prisma.attachment.findUnique({
    where: { id: param(req, "id") },
    include: { ticket: true },
  });
  if (!att) throw notFound("Attachment");
  if (viewer.role !== "ADMIN" && att.uploaderId !== viewer.id) {
    throw forbidden("Only the uploader or an admin can delete this attachment");
  }
  if (["CLOSED", "CANCELLED"].includes(att.ticket.status)) {
    throw forbidden("Attachments on closed tickets can't be deleted");
  }
  await prisma.attachment.delete({ where: { id: att.id } });
  fs.rm(path.join(UPLOAD_DIR, att.storedName), { force: true }, () => {});
  res.status(204).end();
});
