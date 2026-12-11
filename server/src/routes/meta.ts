import { Router } from "express";
import { CATEGORIES, CITIES, OCCASIONS, notificationReadSchema } from "@oviyam/shared";
import { AlbumPackage, Location, Notification } from "../models/Support";
import { authUser, requireAuth } from "../middleware/auth";
import { notFound } from "../lib/errors";
import { validate } from "../middleware/validate";
import { dbState } from "../db";

export const metaRouter = Router();

metaRouter.get("/categories", (_req, res) => {
  res.json({ data: CATEGORIES });
});

metaRouter.get("/cities", (_req, res) => {
  res.json({ data: CITIES });
});

metaRouter.get("/occasions", (_req, res) => {
  res.json({ data: OCCASIONS });
});

metaRouter.get("/locations", async (_req, res) => {
  const locations = await Location.find().sort({ distanceKm: 1 });
  res.json({
    data: locations.map((location) => ({
      id: String(location._id),
      name: location.name,
      category: location.category,
      distanceKm: location.distanceKm,
      shootTypes: location.shootTypes,
      accessNote: location.accessNote,
      tag: location.tag,
      description: location.description,
      imageUrl: location.imageUrl ?? null,
    })),
  });
});

metaRouter.get("/packages", async (_req, res) => {
  const packages = await AlbumPackage.find({ active: true }).sort({ price: 1 });
  res.json({
    data: packages.map((pkg) => ({
      id: String(pkg._id),
      key: pkg.key,
      name: pkg.name,
      pages: pkg.pages,
      photos: pkg.photos,
      size: pkg.size,
      price: pkg.price,
      blurb: pkg.blurb,
    })),
  });
});

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get("/", async (req, res) => {
  const user = authUser(req);
  const items = await Notification.find({ userId: user._id }).sort({ createdAt: -1 }).limit(40);
  const unread = await Notification.countDocuments({ userId: user._id, readAt: null });
  res.json({
    data: items.map((item) => ({
      id: String(item._id),
      type: item.type,
      title: item.title,
      body: item.body,
      link: item.link,
      readAt: item.readAt ? item.readAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
    })),
    meta: { unread },
  });
});

notificationsRouter.patch("/read-all", async (req, res) => {
  await Notification.updateMany(
    { userId: authUser(req)._id, readAt: null },
    { $set: { readAt: new Date() } },
  );
  res.json({ data: { ok: true } });
});

notificationsRouter.patch("/:id/read", validate(notificationReadSchema), async (req, res) => {
  const notification = await Notification.findOne({
    _id: req.params.id,
    userId: authUser(req)._id,
  });
  if (!notification) throw notFound("Notification not found");
  notification.readAt = req.body.read ? new Date() : null;
  await notification.save();
  res.json({ data: { ok: true } });
});

export const healthRouter = Router();
healthRouter.get("/", (_req, res) => {
  res.json({
    data: { status: "ok", database: dbState(), version: "1.0.0", uptime: process.uptime() },
  });
});
