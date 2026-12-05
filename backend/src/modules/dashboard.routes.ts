import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { parse } from "../lib/http.js";
import { ACTIVE_STATUSES, TICKET_PRIORITIES, TICKET_STATUSES } from "../lib/constants.js";
import { userSummary } from "../lib/serializers.js";
import { currentUser, requireAuth, requireRole, type AuthUser } from "../middleware/auth.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

const scopeQuery = z.object({ scope: z.enum(["all", "mine"]).default("all") });

/** REQUESTERs only ever see their own tickets. AGENT/ADMIN can use scope=mine (assigned to them). */
function scopeWhere(viewer: AuthUser, scope: "all" | "mine"): Prisma.TicketWhereInput {
  if (viewer.role === "REQUESTER") return { requesterId: viewer.id };
  if (scope === "mine") return { assigneeId: viewer.id };
  return {};
}

const hoursBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 3600_000;
const round1 = (n: number) => Math.round(n * 10) / 10;

dashboardRouter.get("/summary", async (req, res) => {
  const viewer = currentUser(req);
  const { scope } = parse(scopeQuery, req.query);
  const where = scopeWhere(viewer, scope);
  const now = new Date();

  const [grouped, overdue, unassigned, finished, rated] = await Promise.all([
    prisma.ticket.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.ticket.count({ where: { ...where, status: { in: ACTIVE_STATUSES }, dueAt: { lt: now } } }),
    prisma.ticket.count({ where: { ...where, status: { in: ACTIVE_STATUSES }, assigneeId: null } }),
    prisma.ticket.findMany({
      where: { ...where, resolvedAt: { not: null } },
      select: { createdAt: true, resolvedAt: true, dueAt: true },
    }),
    prisma.ticket.aggregate({ where: { ...where, rating: { not: null } }, _avg: { rating: true }, _count: { rating: true } }),
  ]);

  const byStatus = Object.fromEntries(TICKET_STATUSES.map((s) => [s, 0])) as Record<string, number>;
  for (const g of grouped) byStatus[g.status] = g._count._all;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  const resolutionHours = finished.map((t) => hoursBetween(t.createdAt, t.resolvedAt!));
  const metSla = finished.filter((t) => t.resolvedAt! <= t.dueAt).length;

  res.json({
    data: {
      total,
      byStatus,
      active: byStatus.OPEN + byStatus.IN_PROGRESS + byStatus.WAITING,
      overdue,
      unassigned: viewer.role === "REQUESTER" ? null : unassigned,
      avgResolutionHours: resolutionHours.length
        ? round1(resolutionHours.reduce((a, b) => a + b, 0) / resolutionHours.length)
        : null,
      slaComplianceRate: finished.length ? round1((metSla / finished.length) * 100) : null,
      avgRating: rated._avg.rating ? round1(rated._avg.rating) : null,
      ratingCount: rated._count.rating,
    },
  });
});

const trendQuery = scopeQuery.extend({
  days: z.coerce.number().int().min(7).max(90).default(14),
});

dashboardRouter.get("/trend", async (req, res) => {
  const viewer = currentUser(req);
  const { scope, days } = parse(trendQuery, req.query);
  const where = scopeWhere(viewer, scope);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));

  const [created, resolved] = await Promise.all([
    prisma.ticket.findMany({ where: { ...where, createdAt: { gte: start } }, select: { createdAt: true } }),
    prisma.ticket.findMany({ where: { ...where, resolvedAt: { gte: start } }, select: { resolvedAt: true } }),
  ]);

  const key = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const buckets = new Map<string, { date: string; created: number; resolved: number }>();
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    buckets.set(key(d), { date: key(d), created: 0, resolved: 0 });
  }
  for (const t of created) {
    const b = buckets.get(key(t.createdAt));
    if (b) b.created++;
  }
  for (const t of resolved) {
    const b = buckets.get(key(t.resolvedAt!));
    if (b) b.resolved++;
  }
  res.json({ data: [...buckets.values()] });
});

dashboardRouter.get("/by-category", async (req, res) => {
  const viewer = currentUser(req);
  const { scope } = parse(scopeQuery, req.query);
  const where = scopeWhere(viewer, scope);
  const [grouped, categories] = await Promise.all([
    prisma.ticket.groupBy({ by: ["categoryId"], where, _count: { _all: true } }),
    prisma.category.findMany(),
  ]);
  const data = categories
    .map((c) => ({
      categoryId: c.id,
      name: c.name,
      color: c.color,
      count: grouped.find((g) => g.categoryId === c.id)?._count._all ?? 0,
    }))
    .sort((a, b) => b.count - a.count);
  res.json({ data });
});

dashboardRouter.get("/by-priority", async (req, res) => {
  const viewer = currentUser(req);
  const { scope } = parse(scopeQuery, req.query);
  const where = { ...scopeWhere(viewer, scope), status: { in: ACTIVE_STATUSES } };
  const grouped = await prisma.ticket.groupBy({ by: ["priority"], where, _count: { _all: true } });
  res.json({
    data: TICKET_PRIORITIES.map((p) => ({
      priority: p,
      count: grouped.find((g) => g.priority === p)?._count._all ?? 0,
    })),
  });
});

dashboardRouter.get("/agent-performance", requireRole("ADMIN", "AGENT"), async (_req, res) => {
  const agents = await prisma.user.findMany({
    where: { role: { in: ["AGENT", "ADMIN"] }, isActive: true },
    include: {
      assignedTickets: {
        select: { status: true, createdAt: true, resolvedAt: true, dueAt: true, rating: true },
      },
    },
  });
  const data = agents
    .map((a) => {
      const t = a.assignedTickets;
      const done = t.filter((x) => x.resolvedAt);
      const ratings = t.filter((x) => x.rating !== null).map((x) => x.rating!);
      return {
        agent: userSummary(a),
        assigned: t.length,
        active: t.filter((x) => ACTIVE_STATUSES.includes(x.status as never)).length,
        resolved: done.length,
        avgResolutionHours: done.length
          ? round1(done.reduce((s, x) => s + hoursBetween(x.createdAt, x.resolvedAt!), 0) / done.length)
          : null,
        slaComplianceRate: done.length
          ? round1((done.filter((x) => x.resolvedAt! <= x.dueAt).length / done.length) * 100)
          : null,
        avgRating: ratings.length ? round1(ratings.reduce((s, r) => s + r, 0) / ratings.length) : null,
      };
    })
    .sort((a, b) => b.resolved - a.resolved);
  res.json({ data });
});
