import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  HttpError,
  boolQuery,
  notFound,
  pageMeta,
  paginate,
  paginationQuery,
  param,
  parse,
} from "../lib/http.js";
import { ACTIVE_STATUSES, ROLES } from "../lib/constants.js";
import { userPublic, userSummary } from "../lib/serializers.js";
import { currentUser, requireAuth, requireRole } from "../middleware/auth.js";

export const usersRouter = Router();
usersRouter.use(requireAuth);

/** Active agents + current workload — for the "Assign to" dropdown */
usersRouter.get("/agents", requireRole("ADMIN", "AGENT"), async (_req, res) => {
  const agents = await prisma.user.findMany({
    where: { role: { in: ["AGENT", "ADMIN"] }, isActive: true },
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { assignedTickets: { where: { status: { in: ACTIVE_STATUSES } } } },
      },
    },
  });
  res.json({
    data: agents.map((a) => ({ ...userSummary(a), activeTicketCount: a._count.assignedTickets })),
  });
});

const listQuery = paginationQuery.extend({
  search: z.string().trim().optional(),
  role: z.enum(ROLES).optional(),
  isActive: boolQuery.optional(),
  sortBy: z.enum(["name", "email", "createdAt", "lastLoginAt"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

usersRouter.get("/", requireRole("ADMIN"), async (req, res) => {
  const q = parse(listQuery, req.query);
  const where = {
    ...(q.role && { role: q.role }),
    ...(q.isActive !== undefined && { isActive: q.isActive }),
    ...(q.search && {
      OR: [
        { name: { contains: q.search } },
        { email: { contains: q.search } },
        { department: { contains: q.search } },
      ],
    }),
  };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { [q.sortBy]: q.sortOrder },
      ...paginate(q.page, q.limit),
    }),
  ]);
  res.json({ data: rows.map(userPublic), meta: pageMeta(q.page, q.limit, total) });
});

const createSchema = z.object({
  name: z.string().trim().min(3).max(100),
  email: z.string().trim().toLowerCase().email("Invalid email format"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(ROLES),
  department: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?[0-9][0-9\s-]{7,19}$/, "Invalid phone number").optional(),
});

usersRouter.post("/", requireRole("ADMIN"), async (req, res) => {
  const body = parse(createSchema, req.body);
  if (await prisma.user.findUnique({ where: { email: body.email } })) {
    throw new HttpError(409, "CONFLICT", "Email is already registered", [
      { field: "email", message: "Email is already registered" },
    ]);
  }
  const { password, ...rest } = body;
  const user = await prisma.user.create({
    data: { ...rest, passwordHash: await bcrypt.hash(password, 10) },
  });
  res.status(201).json({ data: userPublic(user) });
});

usersRouter.get("/:id", requireRole("ADMIN"), async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: param(req, "id") },
    include: { _count: { select: { requestedTickets: true, assignedTickets: true } } },
  });
  if (!user) throw notFound("User");
  res.json({
    data: {
      ...userPublic(user),
      stats: {
        requestedTickets: user._count.requestedTickets,
        assignedTickets: user._count.assignedTickets,
      },
    },
  });
});

const updateSchema = z
  .object({
    name: z.string().trim().min(3).max(100),
    role: z.enum(ROLES),
    department: z.string().trim().min(2).max(100),
    phone: z.string().trim().regex(/^\+?[0-9][0-9\s-]{7,19}$/, "Invalid phone number").nullable(),
    isActive: z.boolean(),
  })
  .partial();

usersRouter.patch("/:id", requireRole("ADMIN"), async (req, res) => {
  const id = param(req, "id");
  const body = parse(updateSchema, req.body);
  const me = currentUser(req);
  if (id === me.id && (body.role && body.role !== "ADMIN")) {
    throw new HttpError(400, "VALIDATION_ERROR", "You can't downgrade your own role");
  }
  if (id === me.id && body.isActive === false) {
    throw new HttpError(400, "VALIDATION_ERROR", "You can't deactivate your own account");
  }
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw notFound("User");
  const user = await prisma.user.update({ where: { id }, data: body });
  if (body.isActive === false) {
    await prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  res.json({ data: userPublic(user) });
});
