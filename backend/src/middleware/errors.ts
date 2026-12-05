import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { HttpError } from "../lib/http.js";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: `Endpoint ${req.method} ${req.path} not found` },
  });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details && { details: err.details }) },
    });
    return;
  }
  if (err instanceof multer.MulterError) {
    const tooLarge = err.code === "LIMIT_FILE_SIZE";
    res.status(tooLarge ? 413 : 400).json({
      error: {
        code: tooLarge ? "PAYLOAD_TOO_LARGE" : "VALIDATION_ERROR",
        message: tooLarge ? "Maximum file size is 5 MB" : err.message,
      },
    });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    res.status(409).json({ error: { code: "CONFLICT", message: "This data already exists (duplicate)" } });
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong on the server" } });
}

/** Chaos mode: artificial delay & random errors to practice loading/error states in the frontend */
export async function simulate(req: Request, res: Response, next: NextFunction) {
  if (env.simulateDelayMs > 0) {
    await new Promise((r) => setTimeout(r, env.simulateDelayMs));
  }
  if (env.simulateErrorRate > 0 && req.method === "GET" && Math.random() < env.simulateErrorRate) {
    res.status(503).json({
      error: { code: "SERVICE_UNAVAILABLE", message: "Server is busy (simulated), please try again" },
    });
    return;
  }
  next();
}
