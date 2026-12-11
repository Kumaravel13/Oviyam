import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateAccountSchema,
  type Role,
} from "@oviyam/shared";
import { User } from "../models/User";
import { Session } from "../models/Support";
import { clearSession, createSession, requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { authUser } from "../middleware/auth";
import { conflict, unauthorized } from "../lib/errors";
import { audit } from "../services/audit";

export const authRouter = Router();

function sessionUser(user: { _id: unknown; name: string; email: string; role: Role; phone?: string; avatarUrl?: string }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
  };
}

authRouter.post("/register", validate(registerSchema), async (req, res) => {
  const { name, email, password, phone } = req.body as {
    name: string;
    email: string;
    password: string;
    phone?: string;
  };
  const existing = await User.findOne({ email });
  if (existing) throw conflict("EMAIL_IN_USE", "An account with that email already exists");

  const user = await User.create({
    name,
    email,
    phone,
    role: "customer",
    passwordHash: await bcrypt.hash(password, 10),
  });
  await createSession(String(user._id), req, res);
  await audit(req, { action: "account.register", entityType: "user", entityId: String(user._id) });
  res.status(201).json({ data: { user: sessionUser(user) } });
});

authRouter.post("/login", validate(loginSchema), async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  const user = await User.findOne({ email });
  if (!user || !user.isActive) throw unauthorized("Email or password is incorrect");
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw unauthorized("Email or password is incorrect");

  user.lastLoginAt = new Date();
  await user.save();
  await createSession(String(user._id), req, res);
  res.json({ data: { user: sessionUser(user) } });
});

authRouter.post("/logout", async (req, res) => {
  await clearSession(req, res);
  res.json({ data: { ok: true } });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  res.json({ data: { user: sessionUser(authUser(req)) } });
});

authRouter.patch("/me", requireAuth, validate(updateAccountSchema), async (req, res) => {
  const user = authUser(req);
  const { name, phone } = req.body as { name?: string; phone?: string };
  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  await user.save();
  res.json({ data: { user: sessionUser(user) } });
});

authRouter.patch("/password", requireAuth, validate(changePasswordSchema), async (req, res) => {
  const user = authUser(req);
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw unauthorized("Your current password is incorrect");
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  // Changing a password must revoke every other live session, so a stolen
  // cookie cannot outlive the credential reset.
  await Session.updateMany(
    { userId: user._id, _id: { $ne: req.auth?.sessionId }, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await audit(req, { action: "account.password_changed", entityType: "user", entityId: String(user._id) });
  res.json({ data: { ok: true } });
});
