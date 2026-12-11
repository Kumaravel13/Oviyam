import { Router } from "express";
import { partnerApplySchema, type PartnerApplyInput, type Role } from "@oviyam/shared";
import { Partner } from "../models/Partner";
import { authUser, requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { conflict, forbidden, notFound } from "../lib/errors";
import { audit } from "../services/audit";
import { partnerDetail } from "../services/serialize";

export const partnerRouter = Router();

const roleFor = (kind: PartnerApplyInput["kind"]): Role =>
  kind === "printer" ? "printer" : "delivery";

/** A printer or a delivery partner reads its own application and status. */
partnerRouter.get("/me", requireAuth, async (req, res) => {
  const partner = await Partner.findOne({ userId: authUser(req)._id });
  if (!partner) throw notFound("No partner application yet");
  res.json({ data: partnerDetail(partner) });
});

partnerRouter.post("/apply", requireAuth, validate(partnerApplySchema), async (req, res) => {
  const user = authUser(req);
  const existing = await Partner.findOne({ userId: user._id });
  // A rejected partner corrects its details and returns to the queue. The kind stays
  // as it was, so the account keeps the workspace it was given.
  const resubmitting = existing?.status === "rejected";
  if (existing && !resubmitting) {
    throw conflict("PARTNER_EXISTS", "This account already has a partner application");
  }
  if (user.role !== "customer" && !resubmitting) {
    throw forbidden("Partner applications are for customer accounts. Sign in with the account you work with.");
  }

  const body = req.body as PartnerApplyInput;
  const kind = existing ? existing.kind : body.kind;
  const fields = {
    kind,
    business: body.business,
    address: body.address,
    city: body.city,
    areas: body.areas,
    experience: body.experience,
    phone: body.phone,
    contactEmail: body.contactEmail,
    services: kind === "printer" ? body.services : [],
    turnaroundDays: kind === "printer" ? body.turnaroundDays : undefined,
    vehicles: kind === "delivery" ? body.vehicles : [],
    deliveriesPerDay: kind === "delivery" ? body.deliveriesPerDay : undefined,
    notes: body.notes,
  };

  let partner;
  if (existing) {
    Object.assign(existing, fields, {
      status: "pending",
      submittedAt: new Date(),
      termsAcceptedAt: new Date(),
      reviewNote: undefined,
    });
    await existing.save();
    partner = existing;
  } else {
    partner = await Partner.create({
      userId: user._id,
      ...fields,
      status: "pending",
      submittedAt: new Date(),
      termsAcceptedAt: new Date(),
    });
  }

  const role = roleFor(kind);
  if (user.role !== role) {
    user.role = role;
    await user.save();
  }

  await audit(req, {
    action: resubmitting ? "partner.resubmitted" : "partner.apply",
    entityType: "partner",
    entityId: String(partner._id),
    ...(resubmitting ? { diff: { status: "rejected -> pending" } } : {}),
  });
  res.status(resubmitting ? 200 : 201).json({ data: partnerDetail(partner) });
});
