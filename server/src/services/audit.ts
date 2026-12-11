import type { Request } from "express";
import { AuditLog } from "../models/Support";

export async function audit(
  req: Request | null,
  entry: {
    action: string;
    entityType: string;
    entityId: string;
    diff?: Record<string, unknown>;
  },
): Promise<void> {
  await AuditLog.create({
    actorId: req?.auth?.user._id ?? null,
    actorRole: req?.auth?.user.role,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    diff: entry.diff,
    ip: req?.ip,
  });
}
