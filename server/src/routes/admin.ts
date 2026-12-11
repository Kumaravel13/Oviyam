import { Router } from "express";
import {
  locationInputSchema,
  PARTNER_CHECKS,
  partnerChecksSchema,
  partnerRejectSchema,
  PRINT_PARTNERS,
  rejectSchema,
  verificationApproveSchema,
  type AdminOverviewDto,
  type LocationSuggestionDto,
  type PartnerApplicationDto,
  type ProfileRequestDto,
  type VerificationDto,
} from "@oviyam/shared";
import { AlbumOrder } from "../models/Album";
import { Booking } from "../models/Booking";
import { AuditLog, AlbumPackage, Location, LocationSuggestion, ProfileUpdateRequest } from "../models/Support";
import { Partner } from "../models/Partner";
import { Photographer } from "../models/Photographer";
import { User } from "../models/User";
import { authUser, requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { badRequest, conflict, notFound } from "../lib/errors";
import { audit } from "../services/audit";
import { notify } from "../services/notify";
import { applyProposed } from "../services/profiles";
import { partnerApplication, partnerDetail, photographerSummary } from "../services/serialize";

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole("admin"));

adminRouter.get("/overview", async (_req, res) => {
  const [
    verified,
    awaiting,
    activeBookings,
    completedBookings,
    albumOrders,
    packages,
    waitingBookings,
    pendingPartners,
  ] = await Promise.all([
      Photographer.countDocuments({ status: "verified" }),
      Photographer.countDocuments({ status: "pending" }),
      Booking.countDocuments({ status: { $in: ["requested", "accepted", "scheduled"] } }),
      Booking.countDocuments({ status: "shoot_completed" }),
      AlbumOrder.find(),
      AlbumPackage.find({ active: true }).sort({ price: 1 }),
      Booking.countDocuments({ status: "requested" }),
      Partner.countDocuments({ status: "pending" }),
    ]);

  const withAlbum = await Booking.countDocuments({
    status: "shoot_completed",
    albumProvider: { $ne: null },
  });
  const takeUp = completedBookings ? Math.round((withAlbum / completedBookings) * 100) : 0;
  const average = albumOrders.length
    ? Math.round(albumOrders.reduce((sum, order) => sum + order.packagePrice, 0) / albumOrders.length)
    : 0;

  const pendingProfiles = await ProfileUpdateRequest.countDocuments({ status: "pending" });
  const pendingSuggestions = await LocationSuggestion.countDocuments({ status: "pending" });
  const unassigned = await AlbumOrder.countDocuments({ stage: "collecting", designerId: null });
  const approvedWaiting = await AlbumOrder.countDocuments({ stage: "approved" });
  const handoversWaiting = await Booking.countDocuments({
    status: "shoot_completed",
    "handover.driveUrl": { $exists: true },
    "handover.confirmedAt": null,
  });

  const data: AdminOverviewDto = {
    verifiedPhotographers: verified,
    awaitingVerification: awaiting,
    activeBookings,
    albumTakeUp: takeUp,
    averageAlbumValue: average,
    attention: [
      { key: "verify", label: "Profiles awaiting verification", count: awaiting, href: "/admin/verification" },
      { key: "partners", label: "Partner applications waiting on you", count: pendingPartners, href: "/admin/verification?tab=partners" },
      { key: "updates", label: "Profile changes waiting on you", count: pendingProfiles, href: "/admin/verification?tab=updates" },
      { key: "designer", label: "Album orders without a designer", count: unassigned, href: "/admin/orders" },
      { key: "print", label: "Approved proofs ready for print", count: approvedWaiting, href: "/admin/orders" },
      { key: "requests", label: "Booking requests waiting on studios", count: waitingBookings, href: "/admin/orders" },
      { key: "handover", label: "Photo galleries waiting for a check", count: handoversWaiting, href: "/admin/handover" },
      { key: "locations", label: "Location suggestions from studios", count: pendingSuggestions, href: "/admin/locations" },
    ],
    economics: packages.map((pkg) => ({
      name: pkg.name,
      price: pkg.price,
      partnerCost: pkg.partnerCost,
      margin: pkg.price - pkg.partnerCost,
    })),
  };
  res.json({ data });
});

adminRouter.get("/location-suggestions", async (_req, res) => {
  const suggestions = await LocationSuggestion.find({ status: "pending" })
    .populate("photographerId", "business")
    .sort({ submittedAt: 1 });
  const data: LocationSuggestionDto[] = suggestions.map((suggestion) => {
    const studio = suggestion.photographerId as unknown as { business?: string } | null;
    return {
      id: String(suggestion._id),
      name: suggestion.name,
      note: suggestion.note || undefined,
      studio: studio?.business ?? "Studio",
      submittedAt: suggestion.submittedAt.toISOString(),
    };
  });
  res.json({ data });
});

adminRouter.post("/locations", validate(locationInputSchema), async (req, res) => {
  const location = await Location.create({
    ...req.body,
    imageUrl: req.body.imageUrl || undefined,
  });
  await audit(req, {
    action: "location.created",
    entityType: "location",
    entityId: String(location._id),
    diff: { name: location.name },
  });
  res.status(201).json({ data: { id: String(location._id) } });
});

adminRouter.patch("/locations/:id", validate(locationInputSchema), async (req, res) => {
  const location = await Location.findById(req.params.id);
  if (!location) throw notFound("Location not found");
  Object.assign(location, req.body, { imageUrl: req.body.imageUrl || undefined });
  await location.save();
  await audit(req, {
    action: "location.updated",
    entityType: "location",
    entityId: String(location._id),
    diff: { name: location.name },
  });
  res.json({ data: { id: String(location._id) } });
});

adminRouter.delete("/locations/:id", async (req, res) => {
  const location = await Location.findById(req.params.id);
  if (!location) throw notFound("Location not found");
  await location.deleteOne();
  await audit(req, {
    action: "location.deleted",
    entityType: "location",
    entityId: String(location._id),
    diff: { name: location.name },
  });
  res.json({ data: { ok: true } });
});

adminRouter.post(
  "/location-suggestions/:id/approve",
  validate(locationInputSchema),
  async (req, res) => {
    const suggestion = await LocationSuggestion.findById(req.params.id);
    if (!suggestion) throw notFound("Suggestion not found");
    if (suggestion.status !== "pending") throw conflict("NOT_PENDING", "This suggestion was already reviewed");

    const location = await Location.create({
      ...req.body,
      imageUrl: req.body.imageUrl || undefined,
    });
    suggestion.status = "approved";
    suggestion.reviewedBy = authUser(req)._id;
    suggestion.reviewedAt = new Date();
    await suggestion.save();

    const profile = await Photographer.findById(suggestion.photographerId);
    if (profile) {
      await notify(String(profile.userId), {
        type: "location_suggestion.approved",
        title: "Your location suggestion was added",
        body: `${location.name} is now listed on the shoot locations page.`,
        link: "/locations",
      });
    }
    await audit(req, {
      action: "location_suggestion.approved",
      entityType: "location_suggestion",
      entityId: String(suggestion._id),
      diff: { name: location.name },
    });
    res.status(201).json({ data: { id: String(location._id) } });
  },
);

adminRouter.post("/location-suggestions/:id/reject", async (req, res) => {
  const suggestion = await LocationSuggestion.findById(req.params.id);
  if (!suggestion) throw notFound("Suggestion not found");
  if (suggestion.status !== "pending") throw conflict("NOT_PENDING", "This suggestion was already reviewed");

  suggestion.status = "rejected";
  suggestion.reviewedBy = authUser(req)._id;
  suggestion.reviewedAt = new Date();
  await suggestion.save();

  const profile = await Photographer.findById(suggestion.photographerId);
  if (profile) {
    await notify(String(profile.userId), {
      type: "location_suggestion.reviewed",
      title: "Your location suggestion was reviewed",
      body: `Thanks for suggesting ${suggestion.name}. The team has reviewed it.`,
      link: "/studio",
    });
  }
  await audit(req, {
    action: "location_suggestion.rejected",
    entityType: "location_suggestion",
    entityId: String(suggestion._id),
  });
  res.json({ data: { ok: true } });
});

adminRouter.get("/verifications", async (_req, res) => {
  const profiles = await Photographer.find({ status: "pending" }).populate("userId", "name email");
  const items: VerificationDto[] = profiles.map((profile) => {
    const user = profile.userId as any;
    return {
      id: String(profile._id),
      photographerId: String(profile._id),
      userId: String(user?._id),
      name: user?.name ?? "Photographer",
      business: profile.business,
      workspaceType: profile.workspaceType ?? "studio",
      city: profile.city,
      categories: profile.categories,
      experience: `${profile.experience} years`,
      bio: profile.bio,
      email: user?.email ?? profile.contactEmail ?? "",
      phone: profile.phone,
      address: profile.address,
      references: profile.references,
      previousAlbums: profile.previousAlbums,
      submittedAt: (profile.submittedAt ?? profile.createdAt).toISOString(),
      status: profile.status,
      portfolio: profile.portfolio.map((item) => ({
        id: item.id,
        url: item.url,
        kind: "portfolio",
        visibility: "public",
        alt: item.alt,
        order: item.order,
      })),
    };
  });
  res.json({ data: items });
});

adminRouter.post(
  "/verifications/:id/approve",
  validate(verificationApproveSchema),
  async (req, res) => {
    const profile = await Photographer.findById(req.params.id);
    if (!profile) throw notFound("Profile not found");
    // A rejected studio can correct its details, and an admin may reverse a rejection by
    // mistake. Only a live profile is closed to a second decision.
    if (profile.status !== "pending" && profile.status !== "rejected") {
      throw conflict("ALREADY_VERIFIED", "This studio is already live");
    }

    profile.status = "verified";
    profile.verifiedAt = new Date();
    profile.verifiedBy = authUser(req)._id;
    profile.verifiedChecks = req.body.checks;
    profile.reviewNote = undefined;
    await profile.save();

    await audit(req, {
      action: "verification.approved",
      entityType: "photographer",
      entityId: String(profile._id),
      diff: { checks: req.body.checks },
    });
    await notify(String(profile.userId), {
      type: "profile.verified",
      title: "Your studio is verified",
      body: "Oviyam checked your details. Your profile is live and customers can book you now.",
      link: "/studio",
      email: {
        subject: "Your Oviyam studio is live",
        lines: [
          `${profile.business} passed verification.`,
          "An administrator confirmed your contact details, portfolio and album capability.",
          "Your profile now appears in customer search. Keep packages and availability up to date.",
        ],
        cta: { label: "Open your studio", href: "/studio" },
      },
    });
    res.json({ data: photographerSummary(profile) });
  },
);

adminRouter.post("/verifications/:id/reject", validate(rejectSchema), async (req, res) => {
  const profile = await Photographer.findById(req.params.id);
  if (!profile) throw notFound("Profile not found");
  if (profile.status !== "pending") throw conflict("NOT_PENDING", "This profile was already decided");

  profile.status = "rejected";
  profile.reviewNote = req.body.reason;
  await profile.save();

  await audit(req, {
    action: "verification.rejected",
    entityType: "photographer",
    entityId: String(profile._id),
    diff: { reason: req.body.reason },
  });
  await notify(String(profile.userId), {
    type: "profile.rejected",
    title: "Your studio application needs changes",
    body: req.body.reason,
    link: "/studio",
    email: {
      subject: "Oviyam studio application — changes needed",
      lines: [`We could not verify ${profile.business} yet.`, req.body.reason],
    },
  });
  res.json({ data: photographerSummary(profile) });
});

adminRouter.get("/partner-applications", async (_req, res) => {
  const partners = await Partner.find({ status: "pending" })
    .populate("userId", "name email")
    .sort({ submittedAt: 1 });
  const data: PartnerApplicationDto[] = partners.map(partnerApplication);
  res.json({ data });
});

adminRouter.post(
  "/partner-applications/:id/approve",
  validate(partnerChecksSchema),
  async (req, res) => {
    const partner = await Partner.findById(req.params.id);
    if (!partner) throw notFound("Partner application not found");
    if (partner.status !== "pending" && partner.status !== "rejected") {
      throw conflict("ALREADY_VERIFIED", "This partner is already approved");
    }

    const required = PARTNER_CHECKS[partner.kind].map((check) => check.key);
    const missing = required.filter((key) => !req.body.checks.includes(key));
    if (missing.length) throw badRequest("Confirm every detail before you approve the partner");

    partner.status = "verified";
    partner.verifiedAt = new Date();
    partner.verifiedBy = authUser(req)._id;
    partner.verifiedChecks = required;
    partner.reviewNote = undefined;
    await partner.save();

    await audit(req, {
      action: "partner.approved",
      entityType: "partner",
      entityId: String(partner._id),
      diff: { checks: required },
    });
    await notify(String(partner.userId), {
      type: "partner.verified",
      title: "You are a verified Oviyam partner",
      body: `${partner.business} passed verification. Oviyam can now place work with you.`,
      link: "/partner",
      email: {
        subject: "Your Oviyam partner account is live",
        lines: [
          `${partner.business} passed verification.`,
          "An administrator confirmed your address, contact details and work capacity.",
          "Keep your details current from your partner page.",
        ],
        cta: { label: "Open your partner page", href: "/partner" },
      },
    });
    res.json({ data: partnerDetail(partner) });
  },
);

adminRouter.post("/partner-applications/:id/reject", validate(partnerRejectSchema), async (req, res) => {
  const partner = await Partner.findById(req.params.id);
  if (!partner) throw notFound("Partner application not found");
  if (partner.status !== "pending") throw conflict("NOT_PENDING", "This partner application was already decided");

  partner.status = "rejected";
  partner.reviewNote = req.body.reason;
  await partner.save();

  await audit(req, {
    action: "partner.rejected",
    entityType: "partner",
    entityId: String(partner._id),
    diff: { reason: req.body.reason },
  });
  await notify(String(partner.userId), {
    type: "partner.rejected",
    title: "Your partner application needs changes",
    body: req.body.reason,
    link: "/partner",
    email: {
      subject: "Oviyam partner application — changes needed",
      lines: [`We could not verify ${partner.business} yet.`, req.body.reason],
    },
  });
  res.json({ data: partnerDetail(partner) });
});

adminRouter.get("/profile-requests", async (_req, res) => {
  const requests = await ProfileUpdateRequest.find({ status: "pending" })
    .populate({ path: "photographerId", populate: { path: "userId", select: "name email" } })
    .sort({ submittedAt: 1 });

  const data: ProfileRequestDto[] = requests.map((request) => {
    const profile = request.photographerId as any;
    return {
      id: String(request._id),
      photographerId: String(profile?._id),
      name: profile?.userId?.name ?? "Photographer",
      business: profile?.business ?? "",
      status: request.status,
      submittedAt: request.submittedAt.toISOString(),
      reviewNote: request.reviewNote,
      changedFields: request.changedFields,
      proposed: request.proposed,
    };
  });
  res.json({ data });
});

adminRouter.post("/profile-requests/:id/publish", async (req, res) => {
  const request = await ProfileUpdateRequest.findById(req.params.id);
  if (!request) throw notFound("Request not found");
  if (request.status !== "pending") throw conflict("NOT_PENDING", "This request was already decided");

  const profile = await Photographer.findById(request.photographerId);
  if (!profile) throw notFound("Profile not found");

  await applyProposed(profile, request.proposed);
  request.status = "published";
  request.reviewedBy = authUser(req)._id;
  request.reviewedAt = new Date();
  await request.save();

  await audit(req, {
    action: "profile.published",
    entityType: "photographer",
    entityId: String(profile._id),
    diff: { fields: request.changedFields.map((f) => f.field) },
  });
  await notify(String(profile.userId), {
    type: "profile.published",
    title: "Your profile changes are live",
    body: `${request.changedFields.length} field${request.changedFields.length === 1 ? "" : "s"} updated on your public profile.`,
    link: "/studio?section=profile",
    email: {
      subject: "Your Oviyam profile changes are live",
      lines: [
        "An administrator approved the profile changes you submitted.",
        "Customers now see the updated details.",
      ],
      cta: { label: "View your profile", href: "/studio?section=profile" },
    },
  });
  res.json({ data: { ok: true } });
});

adminRouter.post("/profile-requests/:id/reject", validate(rejectSchema), async (req, res) => {
  const request = await ProfileUpdateRequest.findById(req.params.id);
  if (!request) throw notFound("Request not found");
  if (request.status !== "pending") throw conflict("NOT_PENDING", "This request was already decided");

  request.status = "rejected";
  request.reviewNote = req.body.reason;
  request.reviewedBy = authUser(req)._id;
  request.reviewedAt = new Date();
  await request.save();

  await audit(req, {
    action: "profile.rejected",
    entityType: "profileRequest",
    entityId: String(request._id),
    diff: { reason: req.body.reason },
  });
  const profile = await Photographer.findById(request.photographerId);
  if (profile) {
    await notify(String(profile.userId), {
      type: "profile.rejected",
      title: "Your profile update needs changes",
      body: req.body.reason,
      link: "/studio?section=profile",
      email: {
        subject: "Oviyam profile update — changes needed",
        lines: ["An administrator reviewed your latest profile changes.", req.body.reason],
      },
    });
  }

  res.json({ data: { ok: true } });
});

adminRouter.get("/audit", async (_req, res) => {
  const entries = await AuditLog.find()
    .populate("actorId", "name role")
    .sort({ createdAt: -1 })
    .limit(120);
  res.json({
    data: entries.map((entry) => ({
      id: String(entry._id),
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      diff: entry.diff,
      at: entry.createdAt.toISOString(),
      actor: (entry.actorId as any)?.name ?? entry.actorRole ?? "system",
    })),
  });
});

adminRouter.get("/partners", async (_req, res) => {
  const designers = await User.find({ role: "designer", isActive: true }).select("name email");
  const data = await Promise.all(
    designers.map(async (designer) => ({
      id: String(designer._id),
      name: designer.name,
      email: designer.email,
      activeLoad: await AlbumOrder.countDocuments({
        designerId: designer._id,
        stage: { $nin: ["receipt_confirmed", "delivered"] },
      }),
    })),
  );
  res.json({
    data: {
      designers,
      designersLoad: data,
      printers: PRINT_PARTNERS,
    },
  });
});
