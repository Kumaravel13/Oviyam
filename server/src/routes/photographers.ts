import crypto from "node:crypto";
import { Router } from "express";
import {
  applySchema,
  availabilitySchema,
  BUDGET_BANDS,
  packageSchema,
  photographerQuerySchema,
  profileUpdateSchema,
  type ApplyInput,
} from "@oviyam/shared";
import { Photographer } from "../models/Photographer";
import { ProfileUpdateRequest, MediaAsset, LocationSuggestion } from "../models/Support";
import { User } from "../models/User";
import { authUser, optionalAuth, requireAuth, requireRole } from "../middleware/auth";
import { validate, validatedQuery } from "../middleware/validate";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { audit } from "../services/audit";
import {
  albumFlags,
  applyProposed,
  diffProfile,
  profileForUser,
  slugify,
} from "../services/profiles";
import { myStudioDetail, photographerDetail, photographerSummary } from "../services/serialize";

export const photographerRouter = Router();

/** The profile fields a studio declares when it applies or resubmits. */
function applicationFields(body: ApplyInput) {
  return {
    business: body.business,
    workspaceType: body.workspaceType,
    city: body.city,
    areas: body.areas,
    categories: body.categories,
    experience: body.experience,
    bio: body.bio,
    startingPrice: body.startingPrice,
    phone: body.phone,
    contactEmail: body.contactEmail,
    address: body.address,
    references: body.references,
    previousAlbums: body.previousAlbums,
    album: albumFlags(body.album),
  };
}

type Query = {
  q?: string;
  category?: string;
  area?: string;
  budget?: string;
  sort?: string;
  page: number;
  limit: number;
};

photographerRouter.get("/", validate(photographerQuerySchema, "query"), async (req, res) => {
  const query = validatedQuery<Query>(req);
  const filter: Record<string, unknown> = { status: "verified" };

  if (query.category) filter.categories = query.category;
  if (query.area) filter.areas = { $regex: query.area, $options: "i" };
  if (query.q) {
    filter.$or = [
      { business: { $regex: query.q, $options: "i" } },
      { city: { $regex: query.q, $options: "i" } },
      { categories: { $regex: query.q, $options: "i" } },
    ];
  }
  const band = BUDGET_BANDS.find((b) => b.key === (query.budget ?? "any")) ?? BUDGET_BANDS[0];
  if (band && band.key !== "any") {
    filter.startingPrice = { $gte: band.min, $lte: Number.isFinite(band.max) ? band.max : 10_000_000 };
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    recommended: { "rating.avg": -1, startingPrice: 1 },
    rating: { "rating.avg": -1 },
    price_low: { startingPrice: 1 },
    price_high: { startingPrice: -1 },
  };
  const sort = sortMap[query.sort ?? "recommended"] ?? sortMap.recommended;

  const [items, total] = await Promise.all([
    Photographer.find(filter)
      .populate("userId", "name")
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Photographer.countDocuments(filter),
  ]);

  res.json({
    data: items.map(photographerSummary),
    meta: { total, page: query.page, limit: query.limit },
  });
});

photographerRouter.get("/me", requireAuth, requireRole("photographer"), async (req, res) => {
  const profile = await profileForUser(String(authUser(req)._id));
  if (!profile) throw notFound("No studio profile yet");
  res.json({ data: myStudioDetail(profile) });
});

photographerRouter.get("/me/update-requests", requireAuth, requireRole("photographer"), async (req, res) => {
  const profile = await profileForUser(String(authUser(req)._id));
  if (!profile) throw notFound("No studio profile yet");
  const requests = await ProfileUpdateRequest.find({ photographerId: profile._id })
    .sort({ submittedAt: -1 })
    .limit(10);
  res.json({ data: requests });
});

photographerRouter.post("/apply", requireAuth, validate(applySchema), async (req, res) => {
  const user = authUser(req);
  const existing = await Photographer.findOne({ userId: user._id });
  // A rejected studio may correct its details and return to the queue. Every other
  // existing profile is already decided, and staff accounts must not enter this flow.
  const resubmitting = existing?.status === "rejected";
  if (existing && !resubmitting) {
    throw conflict("PROFILE_EXISTS", "This account already has a studio profile");
  }
  if (user.role !== "customer" && !resubmitting) {
    throw forbidden("Studio applications are for customer accounts. Sign in with the account you shoot with.");
  }

  const body = req.body as ApplyInput;
  const fields = applicationFields(body);
  let profile;

  if (existing) {
    Object.assign(existing, fields, {
      status: "pending",
      submittedAt: new Date(),
      termsAcceptedAt: new Date(),
      reviewNote: undefined,
    });
    await existing.save();
    profile = existing;
  } else {
    const base = slugify(body.business) || "studio";
    let slug = base;
    while (await Photographer.exists({ slug })) {
      slug = `${base}-${crypto.randomBytes(2).toString("hex")}`;
    }
    profile = await Photographer.create({
      userId: user._id,
      slug,
      ...fields,
      status: "pending",
      submittedAt: new Date(),
      termsAcceptedAt: new Date(),
    });
  }

  for (const suggestion of body.locationSuggestions ?? []) {
    const duplicate = await LocationSuggestion.exists({
      photographerId: profile._id,
      name: suggestion.name,
    });
    if (!duplicate) {
      await LocationSuggestion.create({
        photographerId: profile._id,
        name: suggestion.name,
        note: suggestion.note ?? "",
      });
    }
  }

  if (user.role !== "photographer") {
    user.role = "photographer";
    await user.save();
  }

  await audit(req, {
    action: resubmitting ? "photographer.resubmitted" : "photographer.apply",
    entityType: "photographer",
    entityId: String(profile._id),
    ...(resubmitting ? { diff: { status: "rejected -> pending" } } : {}),
  });
  const hydrated = await Photographer.findById(profile._id).populate("userId", "name email phone");
  res.status(resubmitting ? 200 : 201).json({ data: myStudioDetail(hydrated!) });
});

photographerRouter.get("/:slug", optionalAuth, async (req, res) => {
  const profile = await Photographer.findOne({ slug: req.params.slug }).populate(
    "userId",
    "name email",
  );
  if (!profile) throw notFound("Studio not found");

  const user = req.auth?.user;
  const isOwner = user && String(profile.userId) === String(user._id);
  const isAdmin = user?.role === "admin";
  if (profile.status !== "verified" && !isOwner && !isAdmin) {
    throw notFound("This studio is not available yet");
  }
  res.json({
    data: { ...photographerDetail(profile), owner: isOwner, status: profile.status },
  });
});

photographerRouter.post("/me/update-request", requireAuth, requireRole("photographer"), validate(profileUpdateSchema), async (req, res) => {
  const profile = await profileForUser(String(authUser(req)._id));
  if (!profile) throw notFound("No studio profile yet");

  const proposed = req.body as Record<string, unknown>;
  if (proposed.album) proposed.album = albumFlags(proposed.album as Record<string, boolean>);
  const changedFields = diffProfile(profile, proposed);
  if (!changedFields.length) throw badRequest("Nothing has changed yet");

  await ProfileUpdateRequest.updateMany(
    { photographerId: profile._id, status: "pending" },
    { $set: { status: "rejected", reviewNote: "Replaced by a newer request", reviewedAt: new Date() } },
  );

  const request = await ProfileUpdateRequest.create({
    photographerId: profile._id,
    proposed,
    changedFields,
    submittedAt: new Date(),
  });
  await audit(req, {
    action: "photographer.update_requested",
    entityType: "photographer",
    entityId: String(profile._id),
    diff: { changedFields: changedFields.map((c) => c.field) },
  });
  res.status(201).json({ data: request });
});

photographerRouter.patch("/me/availability", requireAuth, requireRole("photographer"), validate(availabilitySchema), async (req, res) => {
  const profile = await profileForUser(String(authUser(req)._id));
  if (!profile) throw notFound("No studio profile yet");
  const before = profile.nextAvailable;
  profile.nextAvailable = req.body.nextAvailable;
  await profile.save();
  await audit(req, {
    action: "photographer.availability_updated",
    entityType: "photographer",
    entityId: String(profile._id),
    diff: { before, after: profile.nextAvailable },
  });
  res.json({ data: photographerDetail(profile) });
});

photographerRouter.post("/me/packages", requireAuth, requireRole("photographer"), validate(packageSchema), async (req, res) => {
  const profile = await profileForUser(String(authUser(req)._id));
  if (!profile) throw notFound("No studio profile yet");
  if (profile.packages.length >= 10) throw badRequest("You can list up to 10 packages");
  const pkg = { id: `pkg-${crypto.randomBytes(3).toString("hex")}`, ...req.body };
  profile.packages.push(pkg);
  await profile.save();
  await audit(req, {
    action: "photographer.package_added",
    entityType: "photographer",
    entityId: String(profile._id),
    diff: { package: pkg.name },
  });
  res.status(201).json({ data: photographerDetail(profile) });
});

photographerRouter.delete("/me/packages/:id", requireAuth, requireRole("photographer"), async (req, res) => {
  const profile = await profileForUser(String(authUser(req)._id));
  if (!profile) throw notFound("No studio profile yet");
  const next = profile.packages.filter((pkg) => pkg.id !== req.params.id);
  if (next.length === profile.packages.length) throw notFound("Package not found");
  profile.packages = next;
  await profile.save();
  await audit(req, {
    action: "photographer.package_removed",
    entityType: "photographer",
    entityId: String(profile._id),
    diff: { packageId: req.params.id },
  });
  res.json({ data: photographerDetail(profile) });
});

photographerRouter.post("/me/portfolio", requireAuth, requireRole("photographer"), async (req, res) => {
  const profile = await profileForUser(String(authUser(req)._id));
  if (!profile) throw notFound("No studio profile yet");
  if (profile.portfolio.length >= 24) throw badRequest("Portfolio is limited to 24 images");
  const { mediaId } = req.body as { mediaId?: string };
  if (!mediaId) throw badRequest("Choose an uploaded image");

  const asset = await MediaAsset.findById(mediaId);
  if (!asset || String(asset.ownerId) !== String(authUser(req)._id)) throw forbidden();
  if (asset.kind !== "portfolio") throw badRequest("Upload this image as portfolio work");

  profile.portfolio.push({
    id: String(asset._id),
    url: asset.url,
    publicId: asset.publicId,
    kind: "portfolio",
    visibility: "public",
    order: profile.portfolio.length,
  });
  await profile.save();
  await audit(req, {
    action: "photographer.portfolio_updated",
    entityType: "photographer",
    entityId: String(profile._id),
  });
  res.status(201).json({ data: photographerDetail(profile) });
});

photographerRouter.delete("/me/portfolio/:id", requireAuth, requireRole("photographer"), async (req, res) => {
  const profile = await profileForUser(String(authUser(req)._id));
  if (!profile) throw notFound("No studio profile yet");
  const next = profile.portfolio.filter((item) => item.id !== req.params.id);
  if (next.length === profile.portfolio.length) throw notFound("Image not found");
  profile.portfolio = next;
  await profile.save();
  await audit(req, {
    action: "photographer.portfolio_updated",
    entityType: "photographer",
    entityId: String(profile._id),
  });
  res.json({ data: photographerDetail(profile) });
});
