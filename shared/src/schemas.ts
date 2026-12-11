import { z } from "zod";
import { DESIGN_CHECKLIST } from "./constants";

const workspaceTypeSchema = z.enum(["studio", "freelancer"]);

/** A share link that a studio hands over must be an https Google Drive link. */
const googleDriveLinkSchema = z
  .string()
  .trim()
  .max(400)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        (url.hostname === "drive.google.com" || url.hostname === "docs.google.com")
      );
    } catch {
      return false;
    }
  }, "Paste the Google Drive share link, starting with https://drive.google.com/");

export const roleSchema = z.enum(["customer", "photographer", "admin", "designer", "delivery", "printer"]);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Use at least 8 characters"),
  phone: z.string().trim().max(20).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8, "Use at least 8 characters"),
});

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(20).optional(),
});

const categorySchema = z.enum([
  "Wedding",
  "Pre-wedding",
  "Baby & maternity",
  "Events",
  "Fashion & portfolio",
]);

const occasionSchema = z.enum([
  "Wedding",
  "Engagement",
  "Pre-wedding",
  "Post-wedding",
  "Maternity",
  "Newborn",
  "Birthday",
  "Housewarming",
  "Other",
]);

export const applySchema = z.object({
  business: z.string().trim().min(2, "Enter your studio name").max(80),
  workspaceType: workspaceTypeSchema,
  city: z.string().trim().min(2).max(40),
  areas: z.array(z.string().trim().min(1)).min(1, "Add at least one service area"),
  categories: z.array(categorySchema).min(1, "Choose at least one category"),
  experience: z.coerce.number().int().min(0).max(60),
  bio: z.string().trim().min(30, "Write at least a couple of sentences").max(600),
  startingPrice: z.coerce.number().int().min(0),
  phone: z.string().trim().max(20).optional(),
  contactEmail: z.string().trim().email().optional(),
  address: z.string().trim().min(8, "Enter the full studio or contact address").max(240),
  references: z.string().trim().max(600).optional(),
  previousAlbums: z.string().trim().max(600).optional(),
  /** The studio must tick the terms before the application is accepted. */
  acceptedTerms: z.literal(true, { error: "Accept the studio terms before you submit" }),
  album: z
    .object({
      enabled: z.boolean(),
      canDesign: z.boolean(),
      canPrint: z.boolean(),
    })
    .default({ enabled: false, canDesign: false, canPrint: false }),
  locationSuggestions: z
    .array(
      z.object({
        name: z.string().trim().min(2, "Enter the place name").max(80),
        note: z.string().trim().max(240).optional(),
      }),
    )
    .max(3)
    .default([]),
});

/** An album printer or a delivery partner applies with the same form and terms. */
export const partnerApplySchema = z
  .object({
    kind: z.enum(["printer", "delivery"]),
    business: z.string().trim().min(2, "Enter your business name").max(80),
    address: z.string().trim().min(8, "Enter the full work address").max(240),
    city: z.string().trim().min(2).max(40),
    areas: z.array(z.string().trim().min(1)).min(1, "Add at least one area you cover"),
    experience: z.coerce.number().int().min(0).max(60),
    phone: z.string().trim().min(6, "Add a phone number the admin can call").max(20),
    contactEmail: z.string().trim().email().optional(),
    services: z.array(z.enum(["album_print", "fine_art", "canvas", "calendars"])).default([]),
    turnaroundDays: z.coerce.number().int().min(1).max(30).optional(),
    vehicles: z.array(z.enum(["bike", "car", "van", "tie_up"])).default([]),
    deliveriesPerDay: z.coerce.number().int().min(1).max(50).optional(),
    notes: z.string().trim().max(600).optional(),
    acceptedTerms: z.literal(true, { error: "Accept the partner terms before you submit" }),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "printer") {
      if (!value.services.length) {
        ctx.addIssue({ code: "custom", path: ["services"], message: "Choose at least one print service" });
      }
      if (!value.turnaroundDays) {
        ctx.addIssue({
          code: "custom",
          path: ["turnaroundDays"],
          message: "Enter the days you need for one album",
        });
      }
    } else {
      if (!value.vehicles.length) {
        ctx.addIssue({ code: "custom", path: ["vehicles"], message: "Choose how you move an album" });
      }
      if (!value.deliveriesPerDay) {
        ctx.addIssue({
          code: "custom",
          path: ["deliveriesPerDay"],
          message: "Enter the deliveries you can make in a day",
        });
      }
    }
  });

export type PartnerApplyInput = z.infer<typeof partnerApplySchema>;

/** The admin confirms every check for the partner kind before approval. */
export const partnerChecksSchema = z.object({
  checks: z.array(z.string().min(1)).min(1, "Confirm every detail before you approve the partner"),
});

export const locationInputSchema = z.object({
  name: z.string().trim().min(2, "Enter a location name").max(80),
  category: z.string().trim().min(2, "Add a category").max(40),
  distanceKm: z.coerce.number().int().min(0).max(500),
  shootTypes: z.array(z.string().trim().min(1)).max(8).default([]),
  accessNote: z.string().trim().max(400).default(""),
  tag: z.string().trim().max(60).default(""),
  description: z.string().trim().max(180).default(""),
  imageUrl: z.string().trim().max(300).optional(),
});

export const profileUpdateSchema = z.object({
  business: z.string().trim().min(2).max(80).optional(),
  workspaceType: workspaceTypeSchema.optional(),
  city: z.string().trim().min(2).max(40).optional(),
  areas: z.array(z.string().trim().min(1)).min(1).optional(),
  categories: z.array(categorySchema).min(1).optional(),
  experience: z.coerce.number().int().min(0).max(60).optional(),
  bio: z.string().trim().min(30).max(600).optional(),
  startingPrice: z.coerce.number().int().min(0).optional(),
  phone: z.string().trim().max(20).optional(),
  contactEmail: z.string().trim().email().optional(),
  address: z.string().trim().max(240).optional(),
  nextAvailable: z.string().trim().max(40).optional(),
  album: z
    .object({ enabled: z.boolean(), canDesign: z.boolean(), canPrint: z.boolean() })
    .optional(),
});

export const packageSchema = z.object({
  name: z.string().trim().min(2).max(60),
  price: z.coerce.number().int().min(0),
  note: z.string().trim().max(200).default(""),
});

export const availabilitySchema = z.object({
  nextAvailable: z.string().trim().max(40),
});

export const bookingCreateSchema = z.object({
  photographerId: z.string().min(1),
  occasion: occasionSchema,
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
  packageId: z.string().min(1),
  note: z.string().trim().max(1000).optional(),
  albumPreference: z.enum(["discuss", "oviyam", "photographer"]).default("discuss"),
});

export const bookingTransitionSchema = z.object({
  to: z.enum(["accepted", "declined", "scheduled", "shoot_completed", "cancelled"]),
  note: z.string().trim().max(500).optional(),
});

export const albumChoiceSchema = z
  .object({
    provider: z.enum(["oviyam", "photographer"]),
    packageId: z.string().optional(),
    photosSelected: z.coerce.number().int().min(1).max(2000).optional(),
    note: z.string().trim().max(800).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.provider === "oviyam" && !value.packageId) {
      ctx.addIssue({ code: "custom", path: ["packageId"], message: "Choose an album package" });
    }
  });

export const albumAssignSchema = z.object({
  designerId: z.string().min(1).optional(),
  printerId: z.string().min(1).optional(),
});

export const albumTransitionSchema = z.object({
  to: z.string().min(2),
  note: z.string().trim().max(800).optional(),
});

export const proofSchema = z.object({
  mediaIds: z.array(z.string().min(1)).min(1, "Attach at least one proof image"),
  note: z.string().trim().max(800).optional(),
});

export const revisionSchema = z.object({
  note: z.string().trim().min(3, "Describe the change you need").max(800),
});

export const rejectSchema = z.object({
  reason: z.string().trim().min(4, "Give the photographer a reason").max(400),
});

export const partnerRejectSchema = z.object({
  reason: z.string().trim().min(4, "Give the partner a reason").max(400),
});

/** An admin approves a studio only after confirming every detail. */
export const verificationApproveSchema = z.object({
  checks: z
    .array(z.enum(["identity", "address", "portfolio", "references", "album"]))
    .refine(
      (values) =>
        (["identity", "address", "portfolio", "references", "album"] as const).every((key) =>
          values.includes(key),
        ),
      "Confirm every detail before you approve the studio",
    ),
});

export const handoverSchema = z.object({
  driveUrl: googleDriveLinkSchema,
  note: z.string().trim().max(500).optional(),
});

export const handoverReviewSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export const messageSchema = z.object({
  body: z.string().trim().min(2, "Write a message").max(2000),
});

export const deliveryUpdateSchema = z.object({
  to: z.enum(["shipping", "delivered"]),
  note: z.string().trim().max(500).optional(),
  trackingCode: z.string().trim().max(40).optional(),
});

/* ── Design review loop ──────────────────────────────────────────────── */

const httpsLink = z
  .string()
  .trim()
  .max(400)
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Paste the design link, starting with https://");

/** A designer sends one version to the admin, with a ticked checklist. */
export const designSendSchema = z
  .object({
    kind: z.enum(["file", "link"]),
    url: httpsLink.optional(),
    mediaId: z.string().min(1).optional(),
    pages: z.coerce.number().int().min(1, "Enter the pages you designed").max(120),
    note: z.string().trim().max(600).optional(),
    checklist: z
      .array(z.string())
      .refine(
        (values) => DESIGN_CHECKLIST.every((line) => values.includes(line)),
        "Tick the pre-send checklist before you send the design",
      ),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "link" && !value.url) {
      ctx.addIssue({ code: "custom", path: ["url"], message: "Paste the design link" });
    }
    if (value.kind === "file" && !value.mediaId) {
      ctx.addIssue({ code: "custom", path: ["mediaId"], message: "Upload the design file first" });
    }
  });

export type DesignSendInput = z.infer<typeof designSendSchema>;

/** The admin either forwards a version to the customer, or returns it with a note. */
export const designReviewSchema = z
  .object({
    version: z.coerce.number().int().min(1),
    decision: z.enum(["forward", "return"]),
    note: z.string().trim().max(600).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.decision === "return" && (value.note ?? "").length < 4) {
      ctx.addIssue({
        code: "custom",
        path: ["note"],
        message: "Tell the designer what to change",
      });
    }
  });

/** A designer reports a photograph that is missing from the studio's photo set. */
export const missingFlagSchema = z.object({
  note: z.string().trim().min(4, "Say which photograph is missing").max(400),
});

/** The admin adds the door details the delivery partner needs. */
export const deliveryBriefSchema = z.object({
  address: z.string().trim().min(8, "Enter the full delivery address").max(240),
  landmark: z.string().trim().max(120).optional(),
  area: z.string().trim().max(60).optional(),
  window: z.string().trim().max(60).optional(),
  instructions: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(20).optional(),
});

/** The receiver's name is the proof of delivery. */
export const deliveryCompleteSchema = z.object({
  receiverName: z.string().trim().min(2, "Enter the name of the person who took the album").max(80),
  note: z.string().trim().max(300).optional(),
});

export const deliveryFailedSchema = z.object({
  reason: z.string().trim().min(4, "Say why the delivery did not happen").max(300),
});

export const notificationReadSchema = z.object({
  read: z.boolean().default(true),
});

export const photographerQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().trim().optional(),
  area: z.string().trim().optional(),
  budget: z.enum(["any", "under15", "15to30", "above30"]).optional(),
  sort: z.enum(["recommended", "price_low", "price_high", "rating"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ApplyInput = z.infer<typeof applySchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type BookingCreateInput = z.infer<typeof bookingCreateSchema>;
export type AlbumChoiceInput = z.infer<typeof albumChoiceSchema>;
export type ProofInput = z.infer<typeof proofSchema>;
export type RevisionInput = z.infer<typeof revisionSchema>;
