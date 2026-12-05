import crypto from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "./prisma.js";
import type { Role } from "./constants.js";

export interface AccessPayload {
  sub: string;
  role: Role;
  name: string;
}

function ttlToSeconds(ttl: string): number {
  const m = /^(\d+)([smhd])?$/.exec(ttl.trim());
  if (!m) return 900;
  const n = Number(m[1]);
  const unit = m[2] ?? "s";
  return n * { s: 1, m: 60, h: 3600, d: 86400 }[unit as "s" | "m" | "h" | "d"];
}

export function signAccessToken(payload: AccessPayload) {
  const expiresIn = ttlToSeconds(env.accessTokenTtl);
  const token = jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn,
  } as SignOptions);
  return { token, expiresIn };
}

export function verifyAccessToken(token: string) {
  return jwt.verify(token, env.jwtAccessSecret) as AccessPayload & {
    iat: number;
    exp: number;
  };
}

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

/** Refresh token = random opaque string; only its hash is stored in the DB. */
export async function issueRefreshToken(userId: string) {
  const raw = crypto.randomBytes(48).toString("base64url");
  const expiresAt = new Date(Date.now() + env.refreshTokenTtlDays * 86400_000);
  await prisma.refreshToken.create({
    data: { tokenHash: sha256(raw), userId, expiresAt },
  });
  return { refreshToken: raw, refreshTokenExpiresAt: expiresAt };
}

export async function findValidRefreshToken(raw: string) {
  const row = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(raw) },
    include: { user: true },
  });
  if (!row || row.revokedAt || row.expiresAt < new Date()) return null;
  return row;
}

export async function revokeRefreshToken(raw: string) {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(raw), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function issueTokenPair(user: { id: string; role: string; name: string }) {
  const { token, expiresIn } = signAccessToken({
    sub: user.id,
    role: user.role as Role,
    name: user.name,
  });
  const refresh = await issueRefreshToken(user.id);
  return {
    accessToken: token,
    tokenType: "Bearer" as const,
    expiresIn,
    refreshToken: refresh.refreshToken,
    refreshTokenExpiresAt: refresh.refreshTokenExpiresAt,
  };
}
