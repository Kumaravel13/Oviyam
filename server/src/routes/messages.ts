import { Router } from "express";
import { messageSchema } from "@oviyam/shared";
import { Photographer } from "../models/Photographer";
import { PhotographerMessage } from "../models/Support";
import { User } from "../models/User";
import { authUser, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { forbidden, notFound } from "../lib/errors";
import { audit } from "../services/audit";
import { notify } from "../services/notify";
import { photographerThreadDto } from "../services/serialize";

/**
 * Secure studio ↔ admin messages.
 *
 * Every read and write is scoped to one studio profile. A photographer can only reach
 * their own thread; administrators can reach every thread. Nothing is sent by email,
 * so contact details and evidence stay inside Oviyam.
 */
export const threadRouter = Router();
threadRouter.use(requireAuth, requireRole("photographer", "admin"));

async function loadThread(photographerId: string, viewer: "admin" | "photographer") {
  const profile = await Photographer.findById(photographerId).populate("userId", "name");
  if (!profile) throw notFound("Studio not found");
  const messages = await PhotographerMessage.find({ photographerId: profile._id })
    .populate("senderId", "name")
    .sort({ createdAt: 1 });
  return { profile, messages, dto: photographerThreadDto(profile, messages as never[], viewer) };
}

async function ownProfile(userId: string) {
  const profile = await Photographer.findOne({ userId }).populate("userId", "name");
  if (!profile) throw notFound("No studio profile yet");
  return profile;
}

threadRouter.get("/", async (req, res) => {
  const user = authUser(req);

  if (user.role === "photographer") {
    const profile = await ownProfile(String(user._id));
    await PhotographerMessage.updateMany(
      { photographerId: profile._id, senderRole: "admin", readByPhotographer: false },
      { $set: { readByPhotographer: true } },
    );
    const thread = await loadThread(String(profile._id), "photographer");
    res.json({ data: [thread.dto] });
    return;
  }

  const profiles = await Photographer.find().populate("userId", "name");
  const messages = await PhotographerMessage.find().populate("senderId", "name").sort({ createdAt: 1 });
  const byProfile = new Map<string, typeof messages>();
  for (const message of messages) {
    const key = String(message.photographerId);
    const bucket = byProfile.get(key);
    if (bucket) bucket.push(message);
    else byProfile.set(key, [message]);
  }

  const threads = profiles
    .map((profile) => photographerThreadDto(profile, (byProfile.get(String(profile._id)) ?? []) as never[], "admin"))
    .sort((a, b) => b.unread - a.unread || b.updatedAt.localeCompare(a.updatedAt));

  res.json({ data: threads });
});

threadRouter.post("/:photographerId/read", async (req, res) => {
  const user = authUser(req);
  if (user.role === "photographer") {
    const profile = await ownProfile(String(user._id));
    if (String(profile._id) !== req.params.photographerId) throw forbidden();
    await PhotographerMessage.updateMany(
      { photographerId: profile._id, senderRole: "admin", readByPhotographer: false },
      { $set: { readByPhotographer: true } },
    );
  } else {
    await PhotographerMessage.updateMany(
      { photographerId: req.params.photographerId, senderRole: "photographer", readByAdmin: false },
      { $set: { readByAdmin: true } },
    );
  }
  res.json({ data: { ok: true } });
});

threadRouter.post("/:photographerId/messages", validate(messageSchema), async (req, res) => {
  const user = authUser(req);
  const profile = await Photographer.findById(req.params.photographerId).populate("userId", "name");
  if (!profile) throw notFound("Studio not found");

  const ownerId = String((profile.userId as unknown as { _id?: unknown })?._id ?? profile.userId);
  if (user.role === "photographer" && ownerId !== String(user._id)) {
    throw forbidden("You can only message Oviyam about your own studio");
  }

  const senderRole = user.role === "admin" ? "admin" : "photographer";
  await PhotographerMessage.create({
    photographerId: profile._id,
    senderId: user._id,
    senderRole,
    body: req.body.body,
    readByAdmin: senderRole === "admin",
    readByPhotographer: senderRole === "photographer",
  });

  await audit(req, {
    action: "message.sent",
    entityType: "photographer",
    entityId: String(profile._id),
    diff: { from: senderRole },
  });

  if (senderRole === "admin") {
    await notify(ownerId, {
      type: "message.admin",
      title: "A message from Oviyam",
      body: req.body.body.slice(0, 140),
      link: "/studio?section=desk",
    });
  } else {
    const admins = await User.find({ role: "admin", isActive: true });
    await Promise.all(
      admins.map((admin) =>
        notify(String(admin._id), {
          type: "message.studio",
          title: `Message from ${profile.business}`,
          body: req.body.body.slice(0, 140),
          link: "/admin/messages",
        }),
      ),
    );
  }

  const thread = await loadThread(String(profile._id), senderRole);
  res.status(201).json({ data: thread.dto });
});
