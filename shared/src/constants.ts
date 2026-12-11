export const ROLES = ["customer", "photographer", "admin", "designer", "delivery", "printer"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  customer: "Customer",
  photographer: "Photographer",
  admin: "Administrator",
  designer: "Album Designer",
  delivery: "Delivery Partner",
  printer: "Album Printer",
};

export const HOME_FOR_ROLE: Record<Role, string> = {
  customer: "/",
  photographer: "/studio",
  admin: "/admin",
  designer: "/designer",
  delivery: "/delivery",
  printer: "/partner",
};

export const CATEGORIES = [
  "Wedding",
  "Pre-wedding",
  "Baby & maternity",
  "Events",
  "Fashion & portfolio",
] as const;

export const CITIES = ["Salem", "Coimbatore", "Erode", "Namakkal", "Madurai", "Trichy"] as const;

export const OCCASIONS = [
  "Wedding",
  "Engagement",
  "Pre-wedding",
  "Post-wedding",
  "Maternity",
  "Newborn",
  "Birthday",
  "Housewarming",
  "Other",
] as const;

export const ALBUM_PREFERENCE_LABELS = {
  discuss: "Discuss later",
  oviyam: "Oviyam should design and arrange the album",
  photographer: "The photographer should make the album",
} as const;

export const BOOKING_STATUSES = [
  "requested",
  "accepted",
  "scheduled",
  "shoot_completed",
  "declined",
  "cancelled",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  requested: "Requested",
  accepted: "Accepted",
  scheduled: "Shoot scheduled",
  shoot_completed: "Shoot completed",
  declined: "Declined",
  cancelled: "Cancelled",
};

export const BOOKING_STEPS = [
  { key: "requested", label: "Requested" },
  { key: "accepted", label: "Accepted" },
  { key: "scheduled", label: "Shoot scheduled" },
  { key: "shoot_completed", label: "Shoot completed" },
] as const;

export const OVIYAM_STAGES = [
  "collecting",
  "design_assigned",
  "proof_ready",
  "revision",
  "approved",
  "printing",
  "quality_check",
  "shipping",
  "delivered",
  "receipt_confirmed",
] as const;

export const PHOTOGRAPHER_STAGES = [
  "requested",
  "accepted",
  "designing",
  "design_ready",
  "revision",
  "approved_for_printing",
  "printing",
  "print_received",
  "final_output",
  "delivered",
  "receipt_confirmed",
] as const;

export type AlbumProvider = "oviyam" | "photographer";
export type OviyamStage = (typeof OVIYAM_STAGES)[number];
export type PhotographerStage = (typeof PHOTOGRAPHER_STAGES)[number];
export type AlbumStage = OviyamStage | PhotographerStage;

export const ALBUM_STAGE_LABELS: Record<AlbumStage, string> = {
  collecting: "Photos selected",
  design_assigned: "Designer assigned",
  proof_ready: "Draft proof ready",
  revision: "In revision",
  approved: "Proof approved",
  printing: "Printing",
  quality_check: "Quality check",
  shipping: "Out for delivery",
  delivered: "Delivered",
  receipt_confirmed: "Receipt confirmed",
  requested: "Request sent",
  accepted: "Request accepted",
  designing: "Designing",
  design_ready: "Design ready",
  approved_for_printing: "Approved for printing",
  print_received: "Print received",
  final_output: "Final output ready",
};

export const ALBUM_STAGE_NOTES: Partial<Record<AlbumStage, string>> = {
  collecting: "The studio's photos are in. Oviyam will assign a designer next.",
  design_assigned: "A designer is building the first proof.",
  proof_ready: "Your proof is ready to review. Approve it or ask for changes.",
  revision: "The designer is working through your notes.",
  approved: "Approved. The album can go to print.",
  printing: "The printer is producing your album.",
  quality_check: "Manual quality inspection before dispatch.",
  shipping: "On its way to you.",
  delivered: "Handed over. Please confirm you received it.",
  receipt_confirmed: "Receipt confirmed. The album journey is complete.",
  requested: "Waiting for the photographer to accept your album request.",
  accepted: "The photographer has taken on your album.",
  designing: "Your photographer is designing the album.",
  design_ready: "Your design is ready. Approve it or request a revision.",
  approved_for_printing: "Approved for printing.",
  print_received: "The printed album has arrived at the studio.",
  final_output: "Final output is ready for handover.",
};

export const ALBUM_PACKAGES = [
  {
    id: "petite",
    name: "Petite",
    pages: 16,
    photos: "20–30 photos",
    size: '8 × 8"',
    price: 5500,
    partnerCost: 3800,
    blurb: "A compact keepsake for smaller shoots.",
  },
  {
    id: "classic",
    name: "Classic",
    pages: 24,
    photos: "30–40 photos",
    size: '10 × 10"',
    price: 8000,
    partnerCost: 5500,
    blurb: "Our most-chosen album for weddings and engagements.",
  },
  {
    id: "heirloom",
    name: "Heirloom",
    pages: 40,
    photos: "50–60 photos",
    size: '12 × 12"',
    price: 12500,
    partnerCost: 8200,
    blurb: "Lay-flat pages with premium art paper and box case.",
  },
] as const;

export const PRINT_PARTNERS = [
  {
    id: "pr1",
    name: "Sivakasi Print Works",
    city: "Sivakasi",
    onTime: 96,
    turnaround: "6–8 days",
    completed: 128,
  },
  {
    id: "pr2",
    name: "Coimbatore Album Co.",
    city: "Coimbatore",
    onTime: 91,
    turnaround: "5–7 days",
    completed: 74,
  },
] as const;

/* ── Photographer workspace and admin checks ─────────────────────────── */

/**
 * A photographer runs a photo studio with a fixed address, or works freelance with a
 * contact address. Both are declared once at registration and checked by an admin.
 */
export const WORKSPACE_TYPES = ["studio", "freelancer"] as const;
export type WorkspaceType = (typeof WORKSPACE_TYPES)[number];

export const WORKSPACE_TYPE_LABELS: Record<WorkspaceType, string> = {
  studio: "Own photo studio",
  freelancer: "Freelance photographer",
};

export const WORKSPACE_ADDRESS_LABELS: Record<WorkspaceType, string> = {
  studio: "Studio address",
  freelancer: "Contact address",
};

/** Every detail an administrator must confirm before a studio goes live. */
export const VERIFICATION_CHECKS = [
  { key: "identity", label: "Name, email and phone belong to a real person" },
  { key: "address", label: "Studio or contact address is complete and reachable" },
  { key: "portfolio", label: "Portfolio photographs are the photographer's own work" },
  { key: "references", label: "References and previous albums check out" },
  { key: "album", label: "Album capability matches what the studio can deliver" },
] as const;

export const VERIFICATION_CHECK_KEYS = [
  "identity",
  "address",
  "portfolio",
  "references",
  "album",
] as const;
export type VerificationCheckKey = (typeof VERIFICATION_CHECK_KEYS)[number];

/* ── Album printers and delivery partners ────────────────────────────── */

/** Two partner kinds join Oviyam with the same application the studios use. */
export const PARTNER_KINDS = ["printer", "delivery"] as const;
export type PartnerKind = (typeof PARTNER_KINDS)[number];

export const PARTNER_KIND_LABELS: Record<PartnerKind, string> = {
  printer: "Album printer",
  delivery: "Delivery partner",
};

export const PARTNER_ADDRESS_LABELS: Record<PartnerKind, string> = {
  printer: "Print workshop address",
  delivery: "Delivery base address",
};

/** Print work a partner can take on. At least one is needed to apply. */
export const PARTNER_SERVICES = [
  { key: "album_print", label: "Album printing" },
  { key: "fine_art", label: "Fine-art prints" },
  { key: "canvas", label: "Canvas and frames" },
  { key: "calendars", label: "Calendars and cards" },
] as const;
export type PartnerService = (typeof PARTNER_SERVICES)[number]["key"];

/** How a delivery partner moves an album. At least one is needed to apply. */
export const PARTNER_VEHICLES = [
  { key: "bike", label: "Two-wheeler" },
  { key: "car", label: "Car" },
  { key: "van", label: "Van" },
  { key: "tie_up", label: "Tie-up courier" },
] as const;
export type PartnerVehicle = (typeof PARTNER_VEHICLES)[number]["key"];

/** Every detail an administrator must confirm before a partner is trusted. */
export const PARTNER_CHECKS = {
  printer: [
    { key: "identity", label: "Name, email and phone belong to a real person" },
    { key: "address", label: "Workshop address is complete and reachable" },
    { key: "equipment", label: "Press and binding can make our album sizes" },
    { key: "capacity", label: "Turnaround and weekly capacity match the promise" },
  ],
  delivery: [
    { key: "identity", label: "Name, email and phone belong to a real person" },
    { key: "address", label: "Base address is complete and reachable" },
    { key: "vehicle", label: "Vehicle can carry an album without damage" },
    { key: "coverage", label: "Areas covered match the Salem delivery routes" },
  ],
} as const;

/* ── Design review loop ─────────────────────────────────────────────── */

/**
 * A designer's send never goes straight to the customer. It waits for the admin, who
 * either forwards it or returns it with a note. Each send is a numbered version.
 */
export const DESIGN_STATUSES = ["sent", "returned", "forwarded", "approved"] as const;
export type DesignStatus = (typeof DESIGN_STATUSES)[number];

export const DESIGN_STATUS_LABELS: Record<DesignStatus, string> = {
  sent: "With admin",
  returned: "Returned",
  forwarded: "With customer",
  approved: "Approved",
};

/** The designer ticks every line before the send button enables. */
export const DESIGN_CHECKLIST = [
  "The page count matches the album package",
  "Every selected photograph is used, or flagged as missing",
  "The file or link opens for the Oviyam admin",
] as const;

/** A revision note says who asked for the change. */
export const REVISION_SOURCES = ["customer", "admin"] as const;
export type RevisionSource = (typeof REVISION_SOURCES)[number];

export const REVISION_SOURCE_LABELS: Record<RevisionSource, string> = {
  customer: "Customer asked",
  admin: "Admin asked",
};

export const BUDGET_BANDS = [
  { key: "any", label: "Any budget", min: 0, max: Number.POSITIVE_INFINITY },
  { key: "under15", label: "Under ₹15,000", min: 0, max: 15000 },
  { key: "15to30", label: "₹15,000 – ₹30,000", min: 15000, max: 30000 },
  { key: "above30", label: "₹30,000+", min: 30000, max: Number.POSITIVE_INFINITY },
] as const;
