import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, boolQuery, notFound, param, parse } from "../lib/http.js";
import { categoryPublic } from "../lib/serializers.js";
import { currentUser, requireAuth, requireRole } from "../middleware/auth.js";

export const categoriesRouter = Router();
categoriesRouter.use(requireAuth);

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const listQuery = z.object({ includeInactive: boolQuery.optional() });

categoriesRouter.get("/", async (req, res) => {
  const q = parse(listQuery, req.query);
  const isAdmin = currentUser(req).role === "ADMIN";
  const rows = await prisma.category.findMany({
    where: q.includeInactive && isAdmin ? {} : { isActive: true },
    orderBy: { name: "asc" },
    include: { _count: { select: { tickets: true } } },
  });
  res.json({
    data: rows.map((c) => ({ ...categoryPublic(c), ticketCount: c._count.tickets })),
  });
});

const bodySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50),
  description: z.string().trim().max(255).nullable().optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a hex value, e.g. #6366F1")
    .optional(),
  icon: z.string().trim().min(1).max(40).optional(),
  isActive: z.boolean().optional(),
});

categoriesRouter.post("/", requireRole("ADMIN"), async (req, res) => {
  const body = parse(bodySchema, req.body);
  const slug = slugify(body.name);
  const dup = await prisma.category.findFirst({ where: { OR: [{ name: body.name }, { slug }] } });
  if (dup) {
    throw new HttpError(409, "CONFLICT", "Category name is already taken", [
      { field: "name", message: "Category name is already taken" },
    ]);
  }
  const cat = await prisma.category.create({ data: { ...body, slug } });
  res.status(201).json({ data: categoryPublic(cat) });
});

categoriesRouter.patch("/:id", requireRole("ADMIN"), async (req, res) => {
  const id = param(req, "id");
  const body = parse(bodySchema.partial(), req.body);
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw notFound("Category");
  const data: Record<string, unknown> = { ...body };
  if (body.name && body.name !== existing.name) {
    const slug = slugify(body.name);
    const dup = await prisma.category.findFirst({
      where: { id: { not: id }, OR: [{ name: body.name }, { slug }] },
    });
    if (dup) {
      throw new HttpError(409, "CONFLICT", "Category name is already taken", [
        { field: "name", message: "Category name is already taken" },
      ]);
    }
    data.slug = slug;
  }
  const cat = await prisma.category.update({ where: { id }, data });
  res.json({ data: categoryPublic(cat) });
});

categoriesRouter.delete("/:id", requireRole("ADMIN"), async (req, res) => {
  const id = param(req, "id");
  const cat = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { tickets: true } } },
  });
  if (!cat) throw notFound("Category");
  if (cat._count.tickets > 0) {
    throw new HttpError(
      409,
      "CONFLICT",
      `Category is used by ${cat._count.tickets} tickets. Deactivate it instead (isActive=false).`,
    );
  }
  await prisma.category.delete({ where: { id } });
  res.status(204).end();
});
