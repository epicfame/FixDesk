import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler, simulate } from "./middleware/errors.js";
import { requireAuth } from "./middleware/auth.js";
import { authRouter } from "./modules/auth.routes.js";
import { categoriesRouter } from "./modules/categories.routes.js";
import { usersRouter } from "./modules/users.routes.js";
import { attachmentsRouter, ticketsRouter, UPLOAD_DIR } from "./modules/tickets.routes.js";
import { dashboardRouter } from "./modules/dashboard.routes.js";
import { notificationsRouter } from "./modules/notifications.routes.js";
import {
  ROLES,
  SLA_HOURS,
  STATUS_TRANSITIONS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  UPLOAD_ALLOWED_MIME,
  UPLOAD_MAX_BYTES,
} from "./lib/constants.js";

export function createApp() {
  const app = express();

  // CSP disabled: this server only serves a JSON API + Swagger UI (which needs inline scripts)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
      exposedHeaders: ["Content-Disposition"],
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(morgan("dev"));

  // ---------- Swagger ----------
  const spec = YAML.parse(fs.readFileSync(path.resolve("openapi/openapi.yaml"), "utf8"));
  spec.servers = [{ url: `${env.baseUrl}/api/v1`, description: "Local" }];
  app.get("/docs/openapi.json", (_req, res) => res.json(spec));
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customSiteTitle: "FixDesk API",
      swaggerOptions: { persistAuthorization: true, displayRequestDuration: true },
    }),
  );

  // ---------- Static uploads ----------
  app.use("/uploads", express.static(UPLOAD_DIR));

  app.get("/", (_req, res) => res.redirect("/docs"));
  app.get("/health", (_req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

  // ---------- API v1 ----------
  const api = express.Router();
  api.use(simulate);
  api.get("/meta/enums", requireAuth, (_req, res) => {
    res.json({
      data: {
        roles: ROLES,
        ticketStatuses: TICKET_STATUSES,
        ticketPriorities: TICKET_PRIORITIES,
        statusTransitions: STATUS_TRANSITIONS,
        slaHours: SLA_HOURS,
        upload: { maxBytes: UPLOAD_MAX_BYTES, allowedMimeTypes: UPLOAD_ALLOWED_MIME },
      },
    });
  });
  api.use("/auth", authRouter);
  api.use("/tickets", ticketsRouter);
  api.use("/attachments", attachmentsRouter);
  api.use("/categories", categoriesRouter);
  api.use("/users", usersRouter);
  api.use("/dashboard", dashboardRouter);
  api.use("/notifications", notificationsRouter);
  app.use("/api/v1", api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
