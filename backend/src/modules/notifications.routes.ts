import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { boolQuery, notFound, pageMeta, paginate, paginationQuery, param, parse } from "../lib/http.js";
import { notificationPublic } from "../lib/serializers.js";
import { currentUser, requireAuth } from "../middleware/auth.js";

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

const listQuery = paginationQuery.extend({ unreadOnly: boolQuery.optional() });

notificationsRouter.get("/", async (req, res) => {
  const viewer = currentUser(req);
  const q = parse(listQuery, req.query);
  const where = { userId: viewer.id, ...(q.unreadOnly && { isRead: false }) };
  const [total, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      include: { ticket: true },
      orderBy: { createdAt: "desc" },
      ...paginate(q.page, q.limit),
    }),
  ]);
  res.json({ data: rows.map(notificationPublic), meta: pageMeta(q.page, q.limit, total) });
});

notificationsRouter.get("/unread-count", async (req, res) => {
  const count = await prisma.notification.count({
    where: { userId: currentUser(req).id, isRead: false },
  });
  res.json({ data: { count } });
});

notificationsRouter.patch("/read-all", async (req, res) => {
  const result = await prisma.notification.updateMany({
    where: { userId: currentUser(req).id, isRead: false },
    data: { isRead: true },
  });
  res.json({ data: { updated: result.count } });
});

notificationsRouter.patch("/:id/read", async (req, res) => {
  const viewer = currentUser(req);
  const n = await prisma.notification.findUnique({
    where: { id: param(req, "id") },
    include: { ticket: true },
  });
  if (!n || n.userId !== viewer.id) throw notFound("Notification");
  const updated = await prisma.notification.update({
    where: { id: n.id },
    data: { isRead: true },
    include: { ticket: true },
  });
  res.json({ data: notificationPublic(updated) });
});
