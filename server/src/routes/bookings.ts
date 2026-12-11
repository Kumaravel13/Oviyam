import { Router } from "express";
import type { HydratedDocument } from "mongoose";
import {
  albumChoiceSchema,
  bookingCreateSchema,
  bookingTransitionSchema,
  findBookingTransition,
  handoverReviewSchema,
  handoverSchema,
  type BookingStatus,
} from "@oviyam/shared";
import { Booking } from "../models/Booking";
import { AlbumOrder, type IAlbumOrder } from "../models/Album";
import { AlbumPackage, Location } from "../models/Support";
import { Photographer } from "../models/Photographer";
import { User } from "../models/User";
import { authUser, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { badRequest, conflict, forbidden, invalidTransition, notFound } from "../lib/errors";
import { audit } from "../services/audit";
import { albumCode, bookingCode } from "../services/codes";
import { notify } from "../services/notify";
import { bookingDto } from "../services/serialize";
import { profileForUser } from "../services/profiles";

export const bookingRouter = Router();

const labels: Record<BookingStatus, string> = {
  requested: "Request sent",
  accepted: "Photographer accepted",
  scheduled: "Shoot scheduled",
  shoot_completed: "Shoot completed",
  declined: "Photographer unavailable",
  cancelled: "Booking cancelled",
};

async function hydrate(booking: any) {
  const userId = booking.photographerId?._id ?? booking.photographerId;
  const profile = await Photographer.findOne({ userId });
  booking.photographerProfile = profile;
  return bookingDto(booking);
}

async function hydrateMany(bookings: any[]) {
  const userIds = bookings.map((b) => b.photographerId?._id ?? b.photographerId);
  const profiles = await Photographer.find({ userId: { $in: userIds } });
  const byUser = new Map(profiles.map((p) => [String(p.userId), p]));
  return bookings.map((booking) => {
    booking.photographerProfile = byUser.get(String(booking.photographerId?._id ?? booking.photographerId));
    return bookingDto(booking);
  });
}

async function ownedBooking(req: any) {
  const booking = await Booking.findById(req.params.id)
    .populate("customerId", "name email phone")
    .populate("photographerId", "name email");
  if (!booking) throw notFound("Booking not found");

  const user = authUser(req);
  const isCustomer = String((booking.customerId as any)._id) === String(user._id);
  const isPhotographer = String((booking.photographerId as any)._id) === String(user._id);
  const isAdmin = user.role === "admin";
  if (!isCustomer && !isPhotographer && !isAdmin) throw forbidden();
  return { booking, isCustomer, isPhotographer, isAdmin, user };
}

bookingRouter.post("/", requireAuth, requireRole("customer"), validate(bookingCreateSchema), async (req, res) => {
  const user = authUser(req);
  const body = req.body;
  const profile = await Photographer.findById(body.photographerId).populate("userId", "name email");
  if (!profile || profile.status !== "verified") throw notFound("That studio is not taking bookings");

  const photographerUserId = (profile.userId as any)._id ?? profile.userId;
  const pkg = profile.packages.find((p) => p.id === body.packageId) ?? profile.packages[0];
  if (!pkg) throw badRequest("This studio has not listed a package yet");
  if (new Date(body.eventDate) < new Date(new Date().toDateString())) {
    throw badRequest("Choose today or a future date");
  }

  const booking = await Booking.create({
    code: await bookingCode(),
    customerId: user._id,
    photographerId: photographerUserId,
    occasion: body.occasion,
    eventDate: body.eventDate,
    packageId: pkg.id,
    packageName: pkg.name,
    amount: pkg.price,
    status: "requested",
    note: body.note,
    albumPreference: body.albumPreference,
    timeline: [{ at: new Date(), label: "Request sent", by: user.name }],
  });

  await audit(req, {
    action: "booking.created",
    entityType: "booking",
    entityId: String(booking._id),
    diff: { code: booking.code, amount: booking.amount },
  });

  await notify(String(photographerUserId), {
    type: "booking.requested",
    title: "New photography request",
    body: `${user.name} asked for ${body.occasion.toLowerCase()} coverage on ${body.eventDate}.`,
    link: "/studio?section=requests",
    email: {
      subject: `New booking request — ${booking.code}`,
      lines: [
        `${user.name} sent a booking request for ${body.occasion} on ${body.eventDate}.`,
        body.albumPreference === "discuss"
          ? "They would like to discuss the album later."
          : "They shared an album preference with the request.",
        body.note ? `Their note: “${body.note}”` : "No extra notes were added.",
      ],
      cta: { label: "Review the request", href: "/studio?section=requests" },
    },
  });

  const populated = await Booking.findById(booking._id)
    .populate("customerId", "name email phone")
    .populate("photographerId", "name email");
  res.status(201).json({ data: await hydrate(populated) });
});

bookingRouter.get("/", requireAuth, async (req, res) => {
  const user = authUser(req);
  const filter: Record<string, unknown> = {};

  if (user.role === "customer") filter.customerId = user._id;
  else if (user.role === "photographer") {
    const profile = await profileForUser(String(user._id));
    if (!profile) throw notFound("No studio profile yet");
    filter.photographerId = (profile.userId as any)._id ?? profile.userId;
  } else if (user.role !== "admin") {
    throw forbidden();
  }

  const bookings = await Booking.find(filter)
    .populate("customerId", "name email phone")
    .populate("photographerId", "name email")
    .sort({ createdAt: -1 });
  res.json({ data: await hydrateMany(bookings) });
});

bookingRouter.get("/:id", requireAuth, async (req, res) => {
  const { booking } = await ownedBooking(req);
  res.json({ data: await hydrate(booking) });
});

bookingRouter.post("/:id/transition", requireAuth, requireRole("customer", "photographer"), validate(bookingTransitionSchema), async (req, res) => {
  const { booking, isCustomer, isPhotographer, user } = await ownedBooking(req);
  const to = req.body.to as BookingStatus;
  const transition = findBookingTransition(booking.status as BookingStatus, to);

  if (!transition) throw invalidTransition(booking.status, to);
  const actorRole = user.role;
  if (!transition.roles.includes(actorRole)) throw forbidden("That step belongs to the other party");
  if (isCustomer && !isPhotographer && actorRole === "photographer") throw forbidden();
  if (isPhotographer && actorRole === "customer") throw forbidden();

  booking.status = to;
  booking.timeline.push({ at: new Date(), label: labels[to], by: user.name });
  await booking.save();

  await audit(req, {
    action: `booking.${to}`,
    entityType: "booking",
    entityId: String(booking._id),
    diff: { code: booking.code, note: req.body.note },
  });

  const photographerUserId = String((booking.photographerId as any)._id ?? booking.photographerId);
  if (to === "accepted" || to === "scheduled") {
    await notify(String((booking.customerId as any)._id), {
      type: `booking.${to}`,
      title: to === "accepted" ? "Your booking was accepted" : "Your shoot date is confirmed",
      body:
        to === "accepted"
          ? `Your ${booking.occasion.toLowerCase()} booking is accepted. The studio will confirm the schedule next.`
          : `Your shoot is scheduled for ${booking.eventDate}.`,
      link: "/bookings",
      email: {
        subject: to === "accepted" ? `Booking accepted — ${booking.code}` : `Shoot confirmed — ${booking.code}`,
        lines: [
          to === "accepted"
            ? `The studio accepted your ${booking.occasion.toLowerCase()} booking.`
            : `Your shoot is scheduled for ${booking.eventDate}.`,
          "You can follow every step from My bookings.",
        ],
        cta: { label: "Open My bookings", href: "/bookings" },
      },
    });
  }

  if (to === "declined") {
    await notify(String((booking.customerId as any)._id), {
      type: "booking.declined",
      title: "The studio could not take this date",
      body: `${booking.packageName} on ${booking.eventDate} was declined. Try another date or studio.`,
      link: "/",
      email: {
        subject: `Booking unavailable — ${booking.code}`,
        lines: [
          "The studio was unavailable for your requested date.",
          "Browse other verified studios in Salem, or send a request for a different date.",
        ],
        cta: { label: "Find another studio", href: "/" },
      },
    });
  }

  if (to === "shoot_completed") {
    await notify(String((booking.customerId as any)._id), {
      type: "booking.completed",
      title: "Your shoot is complete — choose the album",
      body: "Decide who makes your album: Oviyam's design and print team, or the studio.",
      link: "/bookings",
      email: {
        subject: `Choose your album — ${booking.code}`,
        lines: [
          "The shoot is complete. Your photos are ready for the album stage.",
          "Choose Oviyam's managed album service or ask the studio to make it.",
        ],
        cta: { label: "Choose the album path", href: "/bookings" },
      },
    });
  }

  const hydrated = await Booking.findById(booking._id)
    .populate("customerId", "name email phone")
    .populate("photographerId", "name email");
  res.json({ data: await hydrate(hydrated) });
});

bookingRouter.post("/:id/album-choice", requireAuth, requireRole("customer"), validate(albumChoiceSchema), async (req, res) => {
  const { booking, isCustomer } = await ownedBooking(req);
  if (!isCustomer) throw forbidden();
  if (booking.status !== "shoot_completed") throw badRequest("The album opens once the shoot is complete");
  if (booking.albumProvider) throw conflict("ALBUM_ALREADY_CHOSEN", "An album path is already in progress");

  const body = req.body as {
    provider: "oviyam" | "photographer";
    packageId?: string;
    photosSelected?: number;
    note?: string;
  };
  const profile = await Photographer.findOne({ userId: booking.photographerId }).populate("userId", "name");
  if (!profile) throw notFound("Studio not found");

  let order: HydratedDocument<IAlbumOrder>;
  if (body.provider === "oviyam") {
    const pkg = await AlbumPackage.findOne({ key: body.packageId, active: true });
    if (!pkg) throw badRequest("Choose an available album package");
    order = await AlbumOrder.create({
      code: await albumCode(),
      bookingId: booking._id,
      customerId: booking.customerId,
      photographerId: booking.photographerId,
      provider: "oviyam",
      packageId: pkg.key,
      packageName: pkg.name,
      packagePrice: pkg.price,
      pages: pkg.pages,
      photosSelected: body.photosSelected ?? 30,
      stage: "collecting",
      stageHistory: [{ stage: "collecting", at: new Date(), by: "customer", note: body.note }],
    });

    const admins = await User.find({ role: "admin", isActive: true });
    await Promise.all(
      admins.map((admin) =>
        notify(String(admin._id), {
          type: "album.collecting",
          title: "New album order needs a designer",
          body: `${order.code} · ${pkg.name} for ${booking.code}.`,
          link: "/admin/orders",
        }),
      ),
    );
  } else {
    if (!profile.album.enabled || (!profile.album.canDesign && !profile.album.canPrint)) {
      throw badRequest("This studio has not opted into making albums");
    }
    order = await AlbumOrder.create({
      code: await albumCode(),
      bookingId: booking._id,
      customerId: booking.customerId,
      photographerId: booking.photographerId,
      provider: "photographer",
      packageName: "Studio album",
      packagePrice: 0,
      pages: 0,
      photosSelected: body.photosSelected ?? 30,
      stage: "requested",
      stageHistory: [{ stage: "requested", at: new Date(), by: "customer", note: body.note }],
    });

    await notify(String((profile.userId as any)._id ?? profile.userId), {
      type: "album.requested",
      title: "Album request from your customer",
      body: `${booking.code} chose your studio for the album.`,
      link: "/studio?section=albums",
      email: {
        subject: `Album request — ${order.code}`,
        lines: [
          `Your customer chose your studio to design and deliver the album.`,
          "Accept the request to start designing.",
        ],
        cta: { label: "Open album queue", href: "/studio?section=albums" },
      },
    });
  }

  booking.albumProvider = body.provider;
  booking.albumStage = order.stage;
  booking.timeline.push({
    at: new Date(),
    label: body.provider === "oviyam" ? "Oviyam album chosen" : "Studio album chosen",
    by: authUser(req).name,
  });
  await booking.save();

  await audit(req, {
    action: "booking.album_chosen",
    entityType: "album",
    entityId: String(order._id),
    diff: { provider: body.provider, code: order.code },
  });

  res.status(201).json({ data: { orderId: String(order._id), code: order.code } });
});

/**
 * After the shoot, the studio hands the client gallery to Oviyam as a Google Drive
 * link. Only the studio that owns the booking can share it, and only after the shoot
 * is marked complete.
 */
bookingRouter.post(
  "/:id/handover",
  requireAuth,
  requireRole("photographer"),
  validate(handoverSchema),
  async (req, res) => {
    const { booking, isPhotographer, user } = await ownedBooking(req);
    if (!isPhotographer) throw forbidden("Only the studio on this booking can share the photos");
    if (booking.status !== "shoot_completed") {
      throw badRequest("Mark the shoot complete before you share the photos");
    }

    booking.handover = {
      driveUrl: req.body.driveUrl,
      note: req.body.note,
      sharedAt: new Date(),
      sharedBy: user.name,
      reviewNote: null,
      confirmedAt: null,
      confirmedBy: null,
    };
    booking.timeline.push({ at: new Date(), label: "Photos shared with Oviyam", by: user.name });
    await booking.save();

    await audit(req, {
      action: "booking.handover_shared",
      entityType: "booking",
      entityId: String(booking._id),
      diff: { code: booking.code },
    });

    const admins = await User.find({ role: "admin", isActive: true });
    await Promise.all(
      admins.map((admin) =>
        notify(String(admin._id), {
          type: "booking.handover",
          title: "A studio shared a client gallery",
          body: `${booking.code} · ${booking.occasion} · the Drive link is ready to check.`,
          link: "/admin/handover",
        }),
      ),
    );

    const hydrated = await Booking.findById(booking._id)
      .populate("customerId", "name email phone")
      .populate("photographerId", "name email");
    res.json({ data: await hydrate(hydrated) });
  },
);

/** The admin checks the shared link and records that the handover is complete. */
bookingRouter.post(
  "/:id/handover/review",
  requireAuth,
  requireRole("admin"),
  validate(handoverReviewSchema),
  async (req, res) => {
    const { booking, user } = await ownedBooking(req);
    if (!booking.handover?.driveUrl) throw badRequest("This studio has not shared photos yet");

    booking.handover.confirmedAt = new Date();
    booking.handover.confirmedBy = user.name;
    booking.handover.reviewNote = req.body.note ?? null;
    booking.timeline.push({ at: new Date(), label: "Photo handover checked by Oviyam", by: user.name });
    await booking.save();

    await audit(req, {
      action: "booking.handover_reviewed",
      entityType: "booking",
      entityId: String(booking._id),
      diff: { code: booking.code, note: req.body.note },
    });
    const studioUserId = String(
      (booking.photographerId as unknown as { _id?: unknown })?._id ?? booking.photographerId,
    );
    await notify(studioUserId, {
      type: "booking.handover_reviewed",
      title: "Oviyam checked your photo handover",
      body: `${booking.code} · the shared gallery was received.`,
      link: "/studio?section=handover",
    });

    const hydrated = await Booking.findById(booking._id)
      .populate("customerId", "name email phone")
      .populate("photographerId", "name email");
    res.json({ data: await hydrate(hydrated) });
  },
);
