import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { HydratedDocument } from "mongoose";
import type { Role } from "@oviyam/shared";
import { env } from "../env";
import { Session } from "../models/Support";
import { User, type IUser } from "../models/User";
import { forbidden, unauthorized } from "../lib/errors";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: { user: HydratedDocument<IUser>; sessionId: string };
    }
  }
}

const day = 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token + env.SESSION_PEPPER).digest("hex");
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.isProduction,
    path: "/",
    maxAge: env.SESSION_DAYS * day,
  };
}

export async function createSession(userId: string, req: Request, res: Response): Promise<void> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + env.SESSION_DAYS * day);
  await Session.create({
    userId,
    tokenHash: hashToken(token),
    userAgent: req.get("user-agent"),
    ip: req.ip,
    expiresAt,
  });
  res.cookie(env.SESSION_COOKIE_NAME, token, cookieOptions());
}

export async function clearSession(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME];
  if (token) {
    await Session.updateOne({ tokenHash: hashToken(token) }, { $set: { revokedAt: new Date() } });
  }
  res.clearCookie(env.SESSION_COOKIE_NAME, { path: "/" });
}

async function resolve(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME];
  if (!token) return;
  const session = await Session.findOne({
    tokenHash: hashToken(token),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!session) return;
  const user = await User.findById(session.userId);
  if (!user || !user.isActive) return;

  req.auth = { user, sessionId: String(session._id) };

  // Sliding expiry: extend when less than half the window remains.
  const remaining = session.expiresAt.getTime() - Date.now();
  if (remaining < (env.SESSION_DAYS * day) / 2) {
    session.expiresAt = new Date(Date.now() + env.SESSION_DAYS * day);
    await session.save();
    res.cookie(env.SESSION_COOKIE_NAME, token, { ...cookieOptions(), expires: session.expiresAt });
  }
}

export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  try {
    await resolve(req, res);
    next();
  } catch (error) {
    next(error);
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.auth) await resolve(req, res);
    if (!req.auth) throw unauthorized();
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(unauthorized());
    if (!roles.includes(req.auth.user.role)) return next(forbidden());
    next();
  };
}

export function authUser(req: Request): HydratedDocument<IUser> {
  if (!req.auth) throw unauthorized();
  return req.auth.user;
}
