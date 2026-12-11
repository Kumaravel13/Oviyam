import { Router } from "express";
import {
  albumAssignSchema,
  albumTransitionSchema,
  canAlbumTransition,
  designReviewSchema,
  designSendSchema,
  deliveryBriefSchema,
  deliveryCompleteSchema,
  deliveryFailedSchema,
  missingFlagSchema,
  PRINT_PARTNERS,
  proofSchema,
  revisionSchema,
  type AlbumStage,
} from "@oviyam/shared";
import { AlbumOrder } from "../models/Album";
import { Booking } from "../models/Booking";
import { MediaAsset } from "../models/Support";
import { Photographer } from "../models/Photographer";
import { User } from "../models/User";
import { authUser, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { badRequest, forbidden, invalidTransition, notFound } from "../lib/errors";
import { audit } from "../services/audit";
import { accessUrl } from "../services/media";
import { trackingCode } from "../services/codes";
import { notify } from "../services/notify";
import { resolvePrintPartner } from "../services/print-partners";
import { albumDto } from "../services/serialize";
import { profileForUser } from "../services/profiles";

export const albumRouter = Router();

/** Populated documents and raw ObjectIds both resolve to a plain id string. */
const idOf = (value: unknown): string => {
  const candidate = value as { _id?: unknown };
  return String(candidate?._id ?? value);
};

async function loadOrder(id: string) {
  const order = await AlbumOrder.findById(id)
    .populate("customerId", "name email phone")
    .populate("photographerId", "name email")
    .populate("designerId", "name email")
    .populate("bookingId", "code note");
  if (!order) throw notFound("Album order not found");
  return order;
}

async function prepare(order: any) {
  const profile = await Photographer.findOne({ userId: order.photographerId?._id ?? order.photographerId });
  order.photographerProfile = profile;
  if (order.printerId) {
    order.printerName = (await resolvePrintPartner(order.printerId))?.name ?? order.printerId;
  }
  const dto = albumDto(order);

  // Private proofs get a short-lived URL for the authorised reader.
  const ids = dto.proofs.map((p) => p.id);
  if (ids.length) {
    const assets = await MediaAsset.find({ _id: { $in: ids } });
    const byId = new Map(assets.map((a) => [String(a._id), a]));
    dto.proofs = await Promise.all(
      dto.proofs.map(async (proof) => {
        const asset = byId.get(proof.id);
        if (!asset) return proof;
        return {
          ...proof,
          url: asset.visibility === "private" ? await accessUrl(asset) : asset.url,
        };
      }),
    );
  }
  if (dto.deliveryProof) {
    const asset = await MediaAsset.findById(dto.deliveryProof.id).catch(() => null);
    if (asset) dto.deliveryProof.url = asset.visibility === "private" ? await accessUrl(asset) : asset.url;
  }
  return dto;
}

/** A customer only sees designs the admin has forwarded, never a version still in review. */
function forViewer(dto: ReturnType<typeof albumDto>, role: string) {
  if (role !== "customer") return dto;
  return {
    ...dto,
    designs: dto.designs.filter((design) => ["forwarded", "approved"].includes(design.status)),
    missingFlags: [],
  };
}

async function access(order: any, user: { _id: unknown; role: string }): Promise<boolean> {
  if (user.role === "admin") return true;
  if (user.role === "customer") return String(order.customerId?._id ?? order.customerId) === String(user._id);
  if (user.role === "designer") return String(order.designerId?._id ?? order.designerId) === String(user._id);
  if (user.role === "delivery") {
    // A delivery partner sees the orders assigned to them, plus a pickup that no one
    // has claimed yet. Once an order is on the road it belongs to one person.
    if (String(order.deliveryId?._id ?? order.deliveryId ?? "") === String(user._id)) return true;
    return order.stage === "quality_check" && !order.deliveryId;
  }
  if (user.role === "photographer") {
    const profile = await profileForUser(String(user._id));
    return Boolean(profile && idOf(order.photographerId) === idOf(profile.userId));
  }
  return false;
}

async function ownedOrder(req: any) {
  const order = await loadOrder(req.params.id);
  const user = authUser(req);
  if (!(await access(order, user))) throw forbidden();
  return { order, user };
}

albumRouter.get("/", requireAuth, async (req, res) => {
  const user = authUser(req);
  let filter: Record<string, unknown> = {};

  if (user.role === "customer") filter = { customerId: user._id };
  else if (user.role === "photographer") filter = { photographerId: user._id };
  else if (user.role === "designer") filter = { designerId: user._id };
  else if (user.role === "delivery") {
    filter = { $or: [{ deliveryId: user._id }, { stage: "quality_check", deliveryId: null }] };
  } else if (user.role !== "admin") {
    throw forbidden();
  }

  const orders = await AlbumOrder.find(filter)
    .populate("customerId", "name email phone")
    .populate("photographerId", "name email")
    .populate("designerId", "name email")
    .populate("bookingId", "code note")
    .sort({ createdAt: -1 });

  const prepared = await Promise.all(orders.map((order) => prepare(order)));
  res.json({ data: prepared.map((dto) => forViewer(dto, user.role)) });
});

albumRouter.get("/:id", requireAuth, async (req, res) => {
  const { order, user } = await ownedOrder(req);
  res.json({ data: forViewer(await prepare(order), user.role) });
});

albumRouter.post("/:id/assign", requireAuth, requireRole("admin"), validate(albumAssignSchema), async (req, res) => {
  const { order } = await ownedOrder(req);
  const { designerId, printerId } = req.body as { designerId?: string; printerId?: string };
  if (!designerId && !printerId) throw badRequest("Choose a designer or a printer");

  if (designerId) {
    const designer = await User.findOne({ _id: designerId, role: "designer", isActive: true });
    if (!designer) throw badRequest("Choose an active album designer");
    order.designerId = designer._id;
  }
  if (printerId) {
    if (!PRINT_PARTNERS.some((p) => p.id === printerId)) throw badRequest("Choose a print partner");
    order.printerId = printerId;
  }

  if (order.stage === "collecting" && designerId) {
    order.stage = "design_assigned";
    order.stageHistory.push({ stage: "design_assigned", at: new Date(), by: "Oviyam admin" });
    await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: "design_assigned" } });
    await notify(String(designerId), {
      type: "album.assigned",
      title: "A new album is ready to design",
      body: `${order.code} has been assigned to you.`,
      link: "/designer",
    });
  }

  await order.save();
  await audit(req, {
    action: "album.assigned",
    entityType: "album",
    entityId: String(order._id),
    diff: { designerId, printerId },
  });
  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/proof", requireAuth, requireRole("designer", "photographer"), validate(proofSchema), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  const { mediaIds, note } = req.body as { mediaIds: string[]; note?: string };

  if (user.role === "designer" && order.provider !== "oviyam") throw forbidden();
  if (user.role === "photographer" && order.provider !== "photographer") throw forbidden();

  const target: AlbumStage = order.provider === "oviyam" ? "proof_ready" : "design_ready";
  if (!canAlbumTransition(order.provider, order.stage, target, user.role)) {
    throw invalidTransition(order.stage, target);
  }

  const assets = await MediaAsset.find({ _id: { $in: mediaIds } });
  if (assets.length !== mediaIds.length) throw badRequest("One of those images no longer exists");
  for (const asset of assets) {
    if (String(asset.ownerId) !== String(user._id) && user.role !== "admin") {
      throw forbidden("You can only attach images you uploaded");
    }
  }

  for (const asset of assets) {
    order.proofs.push({
      id: String(asset._id),
      url: asset.url,
      publicId: asset.publicId,
      visibility: asset.visibility,
      alt: `${order.code} proof`,
    });
  }

  order.stage = target;
  order.stageHistory.push({ stage: target, at: new Date(), by: user.role, note });
  await order.save();
  await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: target } });

  await audit(req, {
    action: "album.proof_submitted",
    entityType: "album",
    entityId: String(order._id),
    diff: { stage: target, proofs: assets.length },
  });

  await notify(idOf(order.customerId), {
    type: "album.proof_ready",
    title: order.provider === "oviyam" ? "Your album proof is ready" : "Your design is ready",
    body: `Review the ${assets.length === 1 ? "proof" : "proofs"} for ${order.code}. Approve it or request a change.`,
    link: `/albums/${order._id}`,
    email: {
      subject: `Proof ready for review — ${order.code}`,
      lines: [
        "The first design is ready for your review.",
        "Open the order to page through the proof. You can approve it or send revision notes.",
      ],
      cta: { label: "Review the proof", href: `/albums/${order._id}` },
    },
  });

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

/* ── The design loop: designer sends a version, admin forwards or returns it ── */

albumRouter.post("/:id/design", requireAuth, requireRole("designer"), validate(designSendSchema), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  if (order.provider !== "oviyam") throw forbidden("Only Oviyam-managed albums use the design loop");
  if (!["design_assigned", "revision"].includes(order.stage)) {
    throw badRequest("This album is not open for a new design right now");
  }
  if (order.designs.some((design) => design.status === "sent")) {
    throw badRequest("Your last design is still with the admin");
  }

  const { kind, pages, note } = req.body as { kind: "file" | "link"; pages: number; note?: string };
  let url = (req.body.url as string | undefined) ?? undefined;
  let mediaId = (req.body.mediaId as string | undefined) ?? undefined;

  if (kind === "file") {
    if (!mediaId) throw badRequest("Upload the design file first");
    const asset = await MediaAsset.findById(mediaId);
    if (!asset || String(asset.ownerId) !== String(user._id)) {
      throw forbidden("You can only attach files you uploaded");
    }
    url = asset.url;
  } else {
    mediaId = undefined;
  }
  if (!url) throw badRequest("Add the design file or link");

  const version = (order.designs.at(-1)?.version ?? 0) + 1;
  order.designs.push({
    version,
    kind,
    url,
    mediaId,
    pages,
    note,
    status: "sent",
    sentAt: new Date(),
    sentBy: user.name,
  });

  // A design sent after customer revisions closes the revision and waits for the admin.
  if (order.stage === "revision") {
    order.stage = "design_assigned";
    // No note here: the customer reads this history, and the version stays private until
    // the admin forwards it.
    order.stageHistory.push({ stage: "design_assigned", at: new Date(), by: "designer" });
    await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: "design_assigned" } });
  }
  await order.save();

  await audit(req, {
    action: "album.design_sent",
    entityType: "album",
    entityId: String(order._id),
    diff: { version, kind, pages },
  });

  const admins = await User.find({ role: "admin", isActive: true });
  await Promise.all(
    admins.map((admin) =>
      notify(String(admin._id), {
        type: "album.design_sent",
        title: `Design v${version} is ready for review`,
        body: `${order.code} · ${pages} pages`,
        link: "/admin/orders?tab=reviews",
      }),
    ),
  );

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/design/review", requireAuth, requireRole("admin"), validate(designReviewSchema), async (req, res) => {
  const { order } = await ownedOrder(req);
  const user = authUser(req);
  const { version, decision, note } = req.body as {
    version: number;
    decision: "forward" | "return";
    note?: string;
  };

  const design = order.designs.find((entry) => entry.version === version);
  if (!design) throw notFound("That design version is not on this order");
  if (design.status !== "sent") throw badRequest("That design version was already reviewed");

  design.reviewedAt = new Date();
  design.reviewedBy = user.name;

  if (decision === "forward") {
    if (!canAlbumTransition(order.provider, order.stage, "proof_ready", "admin")) {
      throw invalidTransition(order.stage, "proof_ready");
    }
    design.status = "forwarded";

    // A file design also joins the proof gallery, so the customer can page through it.
    if (design.kind === "file" && design.mediaId && !order.proofs.some((proof) => proof.id === design.mediaId)) {
      const asset = await MediaAsset.findById(design.mediaId).catch(() => null);
      if (asset) {
        order.proofs.push({
          id: String(asset._id),
          url: asset.url,
          publicId: asset.publicId,
          visibility: asset.visibility,
          alt: `${order.code} design v${design.version}`,
        });
      }
    }

    order.stage = "proof_ready";
    order.stageHistory.push({
      stage: "proof_ready",
      at: new Date(),
      by: "admin",
      note: `Design v${design.version} forwarded to the customer`,
    });
    await order.save();
    await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: "proof_ready" } });

    await audit(req, {
      action: "album.design_forwarded",
      entityType: "album",
      entityId: String(order._id),
      diff: { version },
    });

    const designLink = design.kind === "link" ? ` Design: ${design.url}` : "";
    await notify(idOf(order.customerId), {
      type: "album.design_forwarded",
      title: "Your album design is ready to review",
      body: `Design v${design.version} for ${order.code} is waiting for your approval.${designLink}`,
      link: `/albums/${order._id}`,
      email: {
        subject: `Design ready for review — ${order.code}`,
        lines: [
          `Your designer sent design v${design.version}.`,
          design.kind === "link" ? `Open the design: ${design.url}` : "Open the order to page through the spreads.",
          "Approve it, or send revision notes.",
        ],
        cta: { label: "Review the design", href: `/albums/${order._id}` },
      },
    });
  } else {
    design.status = "returned";
    design.reviewNote = note ?? null;
    order.revisionNotes.push({
      note: note!,
      at: new Date(),
      by: user.name,
      source: "admin",
    });
    order.stage = "design_assigned";
    // The review note lives on the version and the revision list, not in the history the
    // customer can read.
    order.stageHistory.push({ stage: "design_assigned", at: new Date(), by: "admin" });
    await order.save();
    await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: "design_assigned" } });

    await audit(req, {
      action: "album.design_returned",
      entityType: "album",
      entityId: String(order._id),
      diff: { version, note },
    });

    if (order.designerId) {
      await notify(idOf(order.designerId), {
        type: "album.design_returned",
        title: `Design v${design.version} came back`,
        body: note ?? "The admin returned this design.",
        link: "/designer",
      });
    }
  }

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/flag-missing", requireAuth, requireRole("designer"), validate(missingFlagSchema), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  const note = req.body.note as string;
  order.missingFlags.push({ note, at: new Date(), by: user.name });
  await order.save();

  await audit(req, {
    action: "album.photos_flagged",
    entityType: "album",
    entityId: String(order._id),
    diff: { note },
  });

  await notify(idOf(order.photographerId), {
    type: "album.photos_missing",
    title: "A photograph is missing from the album set",
    body: `${order.code}: ${note}`,
  });
  const admins = await User.find({ role: "admin", isActive: true });
  await Promise.all(
    admins.map((admin) =>
      notify(String(admin._id), {
        type: "album.photos_missing",
        title: "Photographs flagged missing",
        body: `${order.code}: ${note}`,
        link: `/albums/${order._id}`,
      }),
    ),
  );

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/advance-paid", requireAuth, requireRole("admin"), async (req, res) => {
  const { order } = await ownedOrder(req);
  if (!["approved", "printing"].includes(order.stage)) {
    throw badRequest("The advance is recorded once the customer approves the design");
  }
  if (!order.advancePaidAt) order.advancePaidAt = new Date();
  await order.save();

  await audit(req, {
    action: "album.advance_paid",
    entityType: "album",
    entityId: String(order._id),
  });

  if (order.designerId) {
    await notify(idOf(order.designerId), {
      type: "album.advance_paid",
      title: "Advance received",
      body: `The advance for ${order.code} is in. The album can go to printing.`,
      link: "/designer",
    });
  }

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/delivery-brief", requireAuth, requireRole("admin"), validate(deliveryBriefSchema), async (req, res) => {
  const { order } = await ownedOrder(req);
  const body = req.body as {
    address: string;
    landmark?: string;
    area?: string;
    window?: string;
    instructions?: string;
    phone?: string;
  };
  order.deliveryBrief = { ...body };
  await order.save();

  await audit(req, {
    action: "album.delivery_brief",
    entityType: "album",
    entityId: String(order._id),
    diff: { area: body.area, window: body.window },
  });

  if (order.deliveryId) {
    await notify(idOf(order.deliveryId), {
      type: "album.delivery_brief",
      title: "Door details updated",
      body: `${order.code}: the admin added the delivery details.`,
      link: "/delivery",
    });
  }

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/deliver", requireAuth, requireRole("delivery"), validate(deliveryCompleteSchema), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  // `access` already keeps other partners out of an order on the road.
  if (order.stage !== "shipping") throw invalidTransition(order.stage, "delivered");

  const { receiverName, note } = req.body as { receiverName: string; note?: string };
  order.stage = "delivered";
  order.deliveredAt = new Date();
  order.receiverName = receiverName;
  order.deliveryNote = note;
  order.failedAttempt = null;
  order.stageHistory.push({
    stage: "delivered",
    at: new Date(),
    by: "delivery",
    note: `Received by ${receiverName}${note ? ` — ${note}` : ""}`,
  });
  await order.save();
  await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: "delivered" } });

  await audit(req, {
    action: "album.delivered",
    entityType: "album",
    entityId: String(order._id),
    diff: { receiverName },
  });

  await notify(idOf(order.customerId), {
    type: "album.delivered",
    title: "Your album has been delivered",
    body: `Received by ${receiverName}. Please confirm you received it in good condition.`,
    link: `/albums/${order._id}`,
    email: {
      subject: `Album delivered — ${order.code}`,
      lines: [
        `Your album was handed over to ${receiverName}.`,
        "Open the order to confirm receipt.",
      ],
      cta: { label: "Confirm receipt", href: `/albums/${order._id}` },
    },
  });

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/failed-attempt", requireAuth, requireRole("delivery"), validate(deliveryFailedSchema), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  if (order.stage !== "shipping") throw badRequest("Only an album on the road can have a failed attempt");

  const reason = req.body.reason as string;
  order.failedAttempt = { reason, at: new Date(), by: user.name };
  order.stageHistory.push({
    stage: "shipping",
    at: new Date(),
    by: "delivery",
    note: `Delivery attempt failed: ${reason}`,
  });
  await order.save();

  await audit(req, {
    action: "album.delivery_failed",
    entityType: "album",
    entityId: String(order._id),
    diff: { reason },
  });

  const admins = await User.find({ role: "admin", isActive: true });
  await Promise.all(
    admins.map((admin) =>
      notify(String(admin._id), {
        type: "album.delivery_failed",
        title: "A delivery attempt failed",
        body: `${order.code}: ${reason}`,
        link: `/albums/${order._id}`,
      }),
    ),
  );

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/revision", requireAuth, requireRole("customer"), validate(revisionSchema), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  if (!canAlbumTransition(order.provider, order.stage, "revision", user.role)) {
    throw invalidTransition(order.stage, "revision");
  }
  const note = req.body.note as string;
  order.revisionNotes.push({ note, at: new Date(), by: user.name, source: "customer" });
  order.stage = "revision";
  order.stageHistory.push({ stage: "revision", at: new Date(), by: "customer", note });
  await order.save();
  await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: "revision" } });

  await audit(req, {
    action: "album.revision_requested",
    entityType: "album",
    entityId: String(order._id),
    diff: { note },
  });

  const target = order.provider === "oviyam" ? order.designerId : order.photographerId;
  if (target) {
    await notify(idOf(target), {
      type: "album.revision",
      title: "Revision notes from the customer",
      body: note,
      link: order.provider === "oviyam" ? "/designer" : "/studio?section=albums",
    });
  }
  res.json({ data: forViewer(await prepare(await loadOrder(String(order._id))), user.role) });
});

albumRouter.post("/:id/approve", requireAuth, requireRole("customer"), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  const target: AlbumStage = order.provider === "oviyam" ? "approved" : "approved_for_printing";
  if (!canAlbumTransition(order.provider, order.stage, target, user.role)) {
    throw invalidTransition(order.stage, target);
  }
  order.stage = target;
  order.stageHistory.push({ stage: target, at: new Date(), by: "customer" });
  const forwarded = order.designs.filter((design) => design.status === "forwarded").at(-1);
  if (forwarded) {
    forwarded.status = "approved";
    forwarded.reviewedAt = new Date();
    forwarded.reviewedBy = user.name;
  }
  await order.save();
  await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: target } });

  await audit(req, {
    action: "album.approved",
    entityType: "album",
    entityId: String(order._id),
  });

  const recipients =
    order.provider === "oviyam"
      ? (await User.find({ role: "admin", isActive: true })).map((u) => String(u._id))
      : [idOf(order.photographerId)];

  await Promise.all(
    recipients.map((id) =>
      notify(id, {
        type: "album.approved",
        title: "Album proof approved",
        body: `${order.code} is approved and can move to printing.`,
        link: order.provider === "oviyam" ? "/admin/orders" : "/studio?section=albums",
      }),
    ),
  );

  res.json({ data: forViewer(await prepare(await loadOrder(String(order._id))), user.role) });
});

albumRouter.post("/:id/transition", requireAuth, requireRole("admin", "delivery", "photographer"), validate(albumTransitionSchema), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  const to = req.body.to as AlbumStage;

  if (!canAlbumTransition(order.provider, order.stage, to, user.role)) {
    throw invalidTransition(order.stage, to);
  }
  if (to === "receipt_confirmed") throw forbidden("Only the customer can confirm receipt");

  order.stage = to;
  order.stageHistory.push({ stage: to, at: new Date(), by: user.role, note: req.body.note });
  if (to === "shipping") {
    order.deliveryId = user._id;
    order.trackingCode = order.trackingCode ?? (await trackingCode());
  }
  if (to === "delivered") order.deliveredAt = new Date();
  await order.save();
  await Booking.updateOne({ _id: idOf(order.bookingId) }, { $set: { albumStage: to } });

  await audit(req, {
    action: `album.stage_${to}`,
    entityType: "album",
    entityId: String(order._id),
    diff: { from: order.stageHistory.at(-2)?.stage, to, note: req.body.note },
  });

  if (["shipping", "delivered", "printing", "quality_check"].includes(to)) {
    await notify(idOf(order.customerId), {
      type: `album.${to}`,
      title:
        to === "shipping"
          ? "Your album is on its way"
          : to === "delivered"
            ? "Your album has been delivered"
            : to === "printing"
              ? "Your album is at the printer"
              : "Your album passed quality check",
      body:
        to === "shipping"
          ? `Tracking ${order.trackingCode}.`
          : to === "delivered"
            ? "Please confirm you received it in good condition."
            : "Track the remaining steps from the album page.",
      link: `/albums/${order._id}`,
      email: {
        subject: `Album update — ${order.code}`,
        lines: [
          to === "shipping"
            ? `Your album is out for delivery. Tracking code ${order.trackingCode}.`
            : to === "delivered"
              ? "Your album was delivered. Open the order to confirm receipt."
              : `Your album moved to ${String(to).replace(/_/g, " ")}.`,
        ],
        cta: { label: "Open album tracking", href: `/albums/${order._id}` },
      },
    });
  }

  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/delivery-proof", requireAuth, requireRole("delivery"), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  if (!["shipping", "delivered"].includes(order.stage)) {
    throw badRequest("Record the handover before attaching delivery proof");
  }
  const mediaId = req.body?.mediaId as string | undefined;
  if (!mediaId) throw badRequest("Choose an uploaded photograph");

  const asset = await MediaAsset.findById(mediaId);
  if (!asset || String(asset.ownerId) !== String(user._id)) throw forbidden();
  if (asset.kind !== "delivery") throw badRequest("Upload this image as delivery proof");

  order.deliveryProof = {
    id: String(asset._id),
    url: asset.url,
    publicId: asset.publicId,
    visibility: asset.visibility,
    alt: `Delivery proof for ${order.code}`,
  };
  await order.save();
  await audit(req, {
    action: "album.delivery_proof",
    entityType: "album",
    entityId: String(order._id),
  });
  res.json({ data: await prepare(await loadOrder(String(order._id))) });
});

albumRouter.post("/:id/confirm-receipt", requireAuth, requireRole("customer"), async (req, res) => {
  const { order, user } = await ownedOrder(req);
  if (!canAlbumTransition(order.provider, order.stage, "receipt_confirmed", user.role)) {
    throw invalidTransition(order.stage, "receipt_confirmed");
  }

  order.stage = "receipt_confirmed";
  order.receiptConfirmedAt = new Date();
  order.stageHistory.push({ stage: "receipt_confirmed", at: new Date(), by: "customer" });
  await order.save();

  await Booking.updateOne(
    { _id: order.bookingId },
    {
      $set: { albumStage: "receipt_confirmed", albumReceiptConfirmedAt: new Date() },
      $push: { timeline: { at: new Date(), label: "Album receipt confirmed", by: user.name } },
    },
  );

  await audit(req, {
    action: "album.receipt_confirmed",
    entityType: "album",
    entityId: String(order._id),
  });

  const recipients = [idOf(order.photographerId), ...(await User.find({ role: "admin" })).map((u) => String(u._id))];
  await Promise.all(
    recipients.map((id) =>
      notify(id, {
        type: "album.receipt_confirmed",
        title: "Customer confirmed the album",
        body: `${order.code} is complete — delivered and received.`,
        link: order.provider === "oviyam" ? "/admin/orders" : "/studio?section=albums",
      }),
    ),
  );

  res.json({ data: forViewer(await prepare(await loadOrder(String(order._id))), user.role) });
});
