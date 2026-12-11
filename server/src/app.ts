import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { env } from "./env";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { authRouter } from "./routes/auth";
import { photographerRouter } from "./routes/photographers";
import { partnerRouter } from "./routes/partners";
import { bookingRouter } from "./routes/bookings";
import { albumRouter } from "./routes/albums";
import { adminRouter } from "./routes/admin";
import { designerRouter, deliveryRouter } from "./routes/work";
import { mediaRouter } from "./routes/media";
import { healthRouter, metaRouter, notificationsRouter } from "./routes/meta";
import { threadRouter } from "./routes/messages";

const allowedOrigins = new Set(
  [
    env.APP_ORIGIN,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
  ].filter(Boolean),
);

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // One proxy hop (Render, or Vite in local development).
  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        // Leave the response without CORS headers instead of throwing. The
        // CSRF middleware below then returns the documented 403 for writes.
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Private API responses must not be stored by shared or browser caches.
  const noStore = (_req: Request, res: Response, next: NextFunction) => {
    res.set("Cache-Control", "no-store");
    next();
  };
  app.use(
    [
      "/api/auth",
      "/api/bookings",
      "/api/albums",
      "/api/admin",
      "/api/designer",
      "/api/delivery",
      "/api/notifications",
      "/api/photographers/me",
      "/api/partners",
      "/api/threads",
    ],
    noStore,
  );

  // Reject state-changing requests from unknown origins (CSRF defence in depth).
  app.use((req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("origin");
    if (origin && !allowedOrigins.has(origin)) {
      res.status(403).json({ error: { code: "ORIGIN_BLOCKED", message: "Request origin is not allowed" } });
      return;
    }
    next();
  });

  if (!env.isTest) {
    app.use(
      rateLimit({
        windowMs: 60_000,
        limit: 400,
        standardHeaders: "draft-8",
        legacyHeaders: false,
      }),
    );
  }

  app.use(
    "/api/auth/login",
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 20,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      skipSuccessfulRequests: true,
      skip: () => env.isTest,
    }),
  );
  app.use(
    "/api/auth/register",
    rateLimit({
      windowMs: 60 * 60_000,
      limit: 30,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      skip: () => env.isTest,
    }),
  );

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/photographers", photographerRouter);
  app.use("/api/partners", partnerRouter);
  app.use("/api/bookings", bookingRouter);
  app.use("/api/albums", albumRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/designer", designerRouter);
  app.use("/api/delivery", deliveryRouter);
  app.use("/api/media", mediaRouter);
  app.use("/api/meta", metaRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/threads", threadRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
