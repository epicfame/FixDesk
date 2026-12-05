import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, parse } from "../lib/http.js";
import { findValidRefreshToken, issueTokenPair, revokeRefreshToken } from "../lib/auth.js";
import { userPublic } from "../lib/serializers.js";
import { currentUser, requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

const passwordRule = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[0-9]/, "Password must contain a number");

const registerSchema = z.object({
  name: z.string().trim().min(3, "Name must be at least 3 characters").max(100),
  email: z.string().trim().toLowerCase().email("Invalid email format"),
  password: passwordRule,
  department: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?[0-9][0-9\s-]{7,19}$/, "Invalid phone number").optional(),
});

authRouter.post("/register", async (req, res) => {
  const body = parse(registerSchema, req.body);
  const exists = await prisma.user.findUnique({ where: { email: body.email } });
  if (exists) {
    throw new HttpError(409, "CONFLICT", "Email is already registered", [
      { field: "email", message: "Email is already registered" },
    ]);
  }
  const user = await prisma.user.create({
    data: {
      name: body.name,
      email: body.email,
      passwordHash: await bcrypt.hash(body.password, 10),
      department: body.department,
      phone: body.phone,
      role: "REQUESTER",
      lastLoginAt: new Date(),
    },
  });
  const tokens = await issueTokenPair(user);
  res.status(201).json({ data: { ...tokens, user: userPublic(user) } });
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
});

authRouter.post("/login", async (req, res) => {
  const body = parse(loginSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Incorrect email or password");
  }
  if (!user.isActive) {
    throw new HttpError(403, "FORBIDDEN", "Your account has been deactivated. Please contact an admin.");
  }
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });
  const tokens = await issueTokenPair(updated);
  res.json({ data: { ...tokens, user: userPublic(updated) } });
});

const refreshSchema = z.object({ refreshToken: z.string().min(1) });

/** Refresh token rotation: the old token is revoked immediately and a new pair is returned */
authRouter.post("/refresh", async (req, res) => {
  const { refreshToken } = parse(refreshSchema, req.body);
  const row = await findValidRefreshToken(refreshToken);
  if (!row || !row.user.isActive) {
    throw new HttpError(401, "UNAUTHORIZED", "Refresh token is invalid or has expired");
  }
  await revokeRefreshToken(refreshToken);
  const tokens = await issueTokenPair(row.user);
  res.json({ data: { ...tokens, user: userPublic(row.user) } });
});

authRouter.post("/logout", async (req, res) => {
  const { refreshToken } = parse(refreshSchema, req.body);
  await revokeRefreshToken(refreshToken);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: currentUser(req).id } });
  res.json({ data: userPublic(user) });
});

const updateMeSchema = z
  .object({
    name: z.string().trim().min(3).max(100),
    department: z.string().trim().min(2).max(100),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9\s-]{7,19}$/, "Invalid phone number")
      .nullable(),
  })
  .partial();

authRouter.patch("/me", requireAuth, async (req, res) => {
  const body = parse(updateMeSchema, req.body);
  const user = await prisma.user.update({ where: { id: currentUser(req).id }, data: body });
  res.json({ data: userPublic(user) });
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordRule,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "New password must be different from the current one",
  });

authRouter.post("/change-password", requireAuth, async (req, res) => {
  const body = parse(changePasswordSchema, req.body);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: currentUser(req).id } });
  if (!(await bcrypt.compare(body.currentPassword, user.passwordHash))) {
    throw new HttpError(400, "VALIDATION_ERROR", "Current password is incorrect", [
      { field: "currentPassword", message: "Current password is incorrect" },
    ]);
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(body.newPassword, 10) },
    }),
    // sign out of every device
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  res.status(204).end();
});
