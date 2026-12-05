import "dotenv/config";

function num(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export const env = {
  port: num(process.env.PORT, 4000),
  baseUrl: process.env.BASE_URL ?? "http://localhost:4000",
  corsOrigin: (process.env.CORS_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? "dev-access-secret",
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? "dev-refresh-secret",
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL ?? "15m",
  refreshTokenTtlDays: num(process.env.REFRESH_TOKEN_TTL_DAYS, 7),
  simulateDelayMs: num(process.env.SIMULATE_DELAY_MS, 0),
  simulateErrorRate: num(process.env.SIMULATE_ERROR_RATE, 0),
};
