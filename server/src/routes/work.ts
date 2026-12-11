import { Router } from "express";
import { AlbumOrder } from "../models/Album";
import { authUser, requireAuth, requireRole } from "../middleware/auth";
import { albumDto, deliveryOrderDto } from "../services/serialize";
import { resolvePrintPartner } from "../services/print-partners";

export const designerRouter = Router();
designerRouter.use(requireAuth, requireRole("designer"));

designerRouter.get("/queue", async (req, res) => {
  const user = authUser(req);
  const orders = await AlbumOrder.find({
    designerId: user._id,
    stage: { $nin: ["receipt_confirmed"] },
  })
    .populate("customerId", "name email")
    .populate("photographerId", "name")
    .populate("designerId", "name")
    .populate("bookingId", "code note")
    .sort({ updatedAt: 1 });
  res.json({ data: orders.map(albumDto) });
});

export const deliveryRouter = Router();
deliveryRouter.use(requireAuth, requireRole("delivery"));

/**
 * The delivery partner sees unclaimed pickups and the orders assigned to them. Once
 * someone takes an album on the road, it leaves every other partner's list.
 */
deliveryRouter.get("/queue", async (req, res) => {
  const user = authUser(req);
  const orders = await AlbumOrder.find({
    $or: [{ deliveryId: user._id }, { stage: "quality_check", deliveryId: null }],
  })
    .populate("customerId", "name email phone")
    .populate("photographerId", "name")
    .populate("designerId", "name")
    .populate("bookingId", "code note")
    .sort({ updatedAt: 1 });

  const prepared = await Promise.all(
    orders.map(async (order) => deliveryOrderDto(order, await resolvePrintPartner(order.printerId))),
  );
  res.json({ data: prepared });
});
