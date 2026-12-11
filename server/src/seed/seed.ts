import bcrypt from "bcryptjs";
import mongoose, { Types } from "mongoose";
import { pathToFileURL } from "node:url";
import { ALBUM_PACKAGES, PRINT_PARTNERS, VERIFICATION_CHECK_KEYS, type Role } from "@oviyam/shared";
import { connect, disconnect } from "../db";
import { env } from "../env";
import { AlbumOrder } from "../models/Album";
import { Booking } from "../models/Booking";
import { Photographer } from "../models/Photographer";
import {
  AlbumPackage,
  AuditLog,
  EmailMessage,
  Location,
  MediaAsset,
  Notification,
  PhotographerMessage,
  ProfileUpdateRequest,
  Sequence,
  Session,
} from "../models/Support";
import { User } from "../models/User";

// Bundled placeholders live in the client's public folder, so seeded demos never
// depend on an external image host. Keep this in sync with client/public/demo.
const demoPhotos = Array.from(
  { length: 12 },
  (_, index) => `/demo/photo-${String(index + 1).padStart(2, "0")}.svg`,
);

function demoPhoto(seed: string, offset = 0) {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  // Rotating by offset keeps every image in a six-photo portfolio distinct.
  return demoPhotos[(hash + offset) % demoPhotos.length];
}

interface StudioSeed {
  slug: string;
  user: string;
  business: string;
  city: string;
  areas: string[];
  categories: string[];
  experience: number;
  bio: string;
  startingPrice: number;
  nextAvailable: string;
  album: [boolean, boolean, boolean];
  status: "verified" | "pending";
  rating: number;
  reviews: number;
  packages: { name: string; price: number; note: string }[];
}

const studios: StudioSeed[] = [
  {
    slug: "karthik",
    user: "Karthik Viswanathan",
    business: "Karthik Photography",
    city: "Salem",
    areas: ["Salem", "Yercaud"],
    categories: ["Wedding", "Pre-wedding"],
    experience: 9,
    bio: "Two-photographer candid team. Gentle with elders, quick with group shots, and a calm presence through long wedding days.",
    startingPrice: 35000,
    nextAvailable: "20 Nov 2026",
    album: [true, true, true],
    status: "verified",
    rating: 4.8,
    reviews: 42,
    packages: [
      { name: "Silver day", price: 35000, note: "1 day · 2 photographers · 200 edited photos" },
      { name: "Gold two days", price: 60000, note: "2 days · engagement + wedding · 350 edited photos" },
    ],
  },
  {
    slug: "divya",
    user: "Divya Raghavan",
    business: "Divya Lens Studio",
    city: "Salem",
    areas: ["Salem", "Attur"],
    categories: ["Baby & maternity", "Events"],
    experience: 6,
    bio: "Natural-light maternity and newborn sessions at home. Every session includes a relaxed feeding and settling break.",
    startingPrice: 12000,
    nextAvailable: "18 Nov 2026",
    album: [true, true, false],
    status: "verified",
    rating: 4.9,
    reviews: 31,
    packages: [{ name: "Home session", price: 12000, note: "3 hours · 60 edited photos · one location" }],
  },
  {
    slug: "aperture-tales",
    user: "Arun Prakash",
    business: "Aperture Tales",
    city: "Salem",
    areas: ["Salem", "Namakkal"],
    categories: ["Wedding", "Events"],
    experience: 11,
    bio: "Documentary wedding coverage with a second shooter. Known for unobtrusive work during muhurtham and receptions.",
    startingPrice: 28000,
    nextAvailable: "24 Nov 2026",
    album: [true, true, false],
    status: "verified",
    rating: 4.7,
    reviews: 58,
    packages: [{ name: "Wedding day", price: 28000, note: "1 day · 2 photographers · 250 edited photos" }],
  },
  {
    slug: "golden-hour",
    user: "Meera Sundar",
    business: "Golden Hour Co.",
    city: "Salem",
    areas: ["Salem", "Yercaud", "Mettur"],
    categories: ["Pre-wedding", "Wedding"],
    experience: 7,
    bio: "Golden-hour portraits around Yercaud and Mettur. We plan the light first, then the poses — no stiff line-ups.",
    startingPrice: 22000,
    nextAvailable: "22 Nov 2026",
    album: [true, true, true],
    status: "verified",
    rating: 4.8,
    reviews: 37,
    packages: [
      { name: "Sunset couple", price: 22000, note: "Half day · 120 edited photos" },
      { name: "Wedding + album", price: 46000, note: "1 day · 300 edited photos · studio album" },
    ],
  },
  {
    slug: "ink-light",
    user: "Vignesh Bala",
    business: "Ink & Light",
    city: "Salem",
    areas: ["Salem"],
    categories: ["Fashion & portfolio"],
    experience: 5,
    bio: "Editorial portraits for actors, models and small brands. Studio in Fairlands with a paper backdrop wall.",
    startingPrice: 9000,
    nextAvailable: "16 Nov 2026",
    album: [false, false, false],
    status: "verified",
    rating: 4.5,
    reviews: 19,
    packages: [{ name: "Portfolio half day", price: 9000, note: "4 looks · 40 retouched images" }],
  },
  {
    slug: "frame-house",
    user: "Hari Krishnan",
    business: "Salem Frame House",
    city: "Salem",
    areas: ["Salem", "Erode"],
    categories: ["Events", "Wedding"],
    experience: 14,
    bio: "Large-family events and temple functions. Two teams available for simultaneous rituals in different halls.",
    startingPrice: 30000,
    nextAvailable: "2 Dec 2026",
    album: [true, false, false],
    status: "verified",
    rating: 4.6,
    reviews: 66,
    packages: [{ name: "Event coverage", price: 30000, note: "1 day · 2 photographers · 220 edited photos" }],
  },
  {
    slug: "candid-corner",
    user: "Nandhini Raj",
    business: "Candid Corner",
    city: "Salem",
    areas: ["Salem", "Attur"],
    categories: ["Wedding", "Pre-wedding"],
    experience: 4,
    bio: "Young candid team with a light footprint. We travel to family homes across Salem district.",
    startingPrice: 18000,
    nextAvailable: "19 Nov 2026",
    album: [false, false, false],
    status: "verified",
    rating: 4.4,
    reviews: 23,
    packages: [{ name: "Candid day", price: 18000, note: "8 hours · 150 edited photos" }],
  },
  {
    slug: "vaigai",
    user: "Suresh Vaigai",
    business: "Studio Vaigai",
    city: "Namakkal",
    areas: ["Namakkal", "Salem"],
    categories: ["Wedding", "Events"],
    experience: 16,
    bio: "Traditional coverage with studio lighting and a family-group checklist. Prints handled in-house.",
    startingPrice: 26000,
    nextAvailable: "28 Nov 2026",
    album: [true, false, false],
    status: "verified",
    rating: 4.5,
    reviews: 71,
    packages: [{ name: "Traditional wedding", price: 26000, note: "1 day · 200 edited photos" }],
  },
  {
    slug: "preethi-portraits",
    user: "Preethi Mani",
    business: "Preethi Portraits",
    city: "Salem",
    areas: ["Salem"],
    categories: ["Baby & maternity", "Fashion & portfolio"],
    experience: 5,
    bio: "Soft, quiet sessions for mothers and babies, plus simple headshots for work profiles.",
    startingPrice: 8500,
    nextAvailable: "17 Nov 2026",
    album: [false, false, false],
    status: "verified",
    rating: 4.9,
    reviews: 27,
    packages: [{ name: "Maternity hour", price: 8500, note: "90 minutes · 35 edited photos" }],
  },
  {
    slug: "lens-loom",
    user: "Gayathri Iyer",
    business: "Lens & Loom",
    city: "Coimbatore",
    areas: ["Coimbatore", "Salem"],
    categories: ["Pre-wedding", "Fashion & portfolio"],
    experience: 8,
    bio: "Pre-wedding stories built around a place — hill roads, textile mills, old houses. Travel included within 80 km.",
    startingPrice: 24000,
    nextAvailable: "5 Dec 2026",
    album: [true, true, false],
    status: "verified",
    rating: 4.7,
    reviews: 34,
    packages: [{ name: "Story half day", price: 24000, note: "5 hours · 2 locations · 90 edited photos" }],
  },
  {
    slug: "wedding-chapter",
    user: "Aravind Natarajan",
    business: "The Wedding Chapter",
    city: "Salem",
    areas: ["Salem", "Erode", "Namakkal"],
    categories: ["Wedding", "Events"],
    experience: 12,
    bio: "Full wedding-week coverage: muhurtham, reception and a family film. Clear delivery dates in writing.",
    startingPrice: 45000,
    nextAvailable: "10 Dec 2026",
    album: [true, true, true],
    status: "verified",
    rating: 4.8,
    reviews: 49,
    packages: [{ name: "Wedding week", price: 45000, note: "2 days · photo + film · 400 edited photos" }],
  },
  {
    slug: "little-light",
    user: "Kavya Mohan",
    business: "Little Light Studio",
    city: "Salem",
    areas: ["Salem", "Yercaud"],
    categories: ["Baby & maternity", "Birthday"],
    experience: 3,
    bio: "First-birthday and newborn shoots with a small home setup. Sibling-friendly and unhurried.",
    startingPrice: 7000,
    nextAvailable: "15 Nov 2026",
    album: [false, false, false],
    status: "verified",
    rating: 4.3,
    reviews: 12,
    packages: [{ name: "First birthday", price: 7000, note: "2 hours · 50 edited photos" }],
  },
  {
    slug: "aravind-clicks",
    user: "Aravind Selvam",
    business: "Aravind Clicks",
    city: "Salem",
    areas: ["Salem"],
    categories: ["Events"],
    experience: 2,
    bio: "Applying to join Oviyam. Event coverage with one assistant and same-week previews.",
    startingPrice: 10000,
    nextAvailable: "1 Dec 2026",
    album: [false, false, false],
    status: "pending",
    rating: 0,
    reviews: 0,
    packages: [{ name: "Event half day", price: 10000, note: "5 hours · 80 edited photos" }],
  },
  {
    slug: "moonlight-frames",
    user: "Nivetha Devi",
    business: "Moonlight Frames",
    city: "Erode",
    areas: ["Erode", "Salem"],
    categories: ["Pre-wedding"],
    experience: 3,
    bio: "Applying to join Oviyam. Night and low-light couple portraits around the Cauvery.",
    startingPrice: 14000,
    nextAvailable: "8 Dec 2026",
    album: [false, false, false],
    status: "pending",
    rating: 0,
    reviews: 0,
    packages: [{ name: "Evening couple", price: 14000, note: "3 hours · 60 edited photos" }],
  },
];

/** Studios without a fixed premises. Their contact address is checked by admin. */
const FREELANCE_STUDIOS = new Set(["divya", "golden-hour", "preethi-portraits", "little-light"]);

const locations = [
  { name: "Anna Park", category: "Park", distanceKm: 3, shootTypes: ["Baby & maternity", "Family"], accessNote: "Public park, free entry. Best light before 9 am.", tag: "Casual & family", description: "For casual couple and family photographs.", imageUrl: "/locations/anna-park.webp" },
  { name: "1008 Lingam Temple", category: "Temple", distanceKm: 6, shootTypes: ["Post-wedding", "Events"], accessNote: "Photography with prior permission from the temple office. Traditional wear advised; avoid festival crowds.", tag: "Traditional & spiritual", description: "For traditional and spiritual photographs.", imageUrl: "/locations/lingam-temple.webp" },
  { name: "Kurumbapatti Zoological Park", category: "Nature", distanceKm: 15, shootTypes: ["Family", "Pre-wedding"], accessNote: "Entry ticket per person. Greenery backdrops year-round.", tag: "Greenery & nature", description: "For greenery and nature portraits.", imageUrl: "/locations/kurumbapatti-zoo.webp" },
  { name: "Yercaud Lake", category: "Lake", distanceKm: 28, shootTypes: ["Pre-wedding", "Engagement"], accessNote: "Boating jetty and gardens open sunrise to sunset. Early mornings are quietest.", tag: "Mountains & romance", description: "For cinematic mountain photographs and romantic lake portraits.", imageUrl: "/locations/yercaud-hills.webp" },
  { name: "Yercaud Rose Garden", category: "Garden", distanceKm: 30, shootTypes: ["Pre-wedding", "Baby & maternity"], accessNote: "Small entry ticket. The garden is at its best from December to February; weekday mornings are quietest.", tag: "Colourful romance", description: "For colourful romantic photographs.", imageUrl: "/locations/rose-garden.webp" },
  { name: "Pagoda Point & Pyramid Point, Yercaud", category: "Viewpoint", distanceKm: 32, shootTypes: ["Pre-wedding", "Fashion & portfolio"], accessNote: "Sunrise and sunset viewpoints near Yercaud. The ghat road closes after dark, so plan the return.", tag: "Dramatic landscapes", description: "For dramatic landscape portraits.", imageUrl: "/locations/pagoda-point.webp" },
  { name: "Kiliyur Falls", category: "Waterfall", distanceKm: 33, shootTypes: ["Pre-wedding", "Fashion & portfolio"], accessNote: "Seasonal falls near Yercaud; a steep stepped trail, so carry water and wear grippy shoes. Best after the monsoon.", tag: "Waterfalls", description: "For waterfall photographs.", imageUrl: "/locations/kiliyur-falls.webp" },
  { name: "Sankagiri Fort", category: "Heritage & trek", distanceKm: 38, shootTypes: ["Fashion & portfolio", "Pre-wedding"], accessNote: "Short trek to the top. Carry water; the sunset slot is best.", tag: "Royal heritage", description: "For royal and heritage-style photographs.", imageUrl: "/locations/sankagiri-fort.webp" },
  { name: "Mettur Dam and Ellis Park", category: "Waterside", distanceKm: 52, shootTypes: ["Engagement", "Pre-wedding"], accessNote: "Check the dam water-release schedule; PWD permission for tripod setups. Ellis Park is open during daylight.", tag: "Grand landscapes", description: "For grand landscape photographs.", imageUrl: "/locations/mettur-dam.webp" },
];

/**
 * What this seed creates. `npm run seed` verifies these numbers against the database
 * after inserting, so they cannot drift from reality, and prints them as its summary.
 *
 * The documentation checker (`src/tests/doc-counts.test.ts`) compares README and
 * docs against this same object, so changing the seed without updating the docs fails
 * `npm test`.
 */
export const SEED_COUNTS = {
  studioProfiles: studios.length,
  verifiedStudios: studios.filter((studio) => studio.status === "verified").length,
  pendingStudios: studios.filter((studio) => studio.status === "pending").length,
  bookings: 5,
  albumOrders: 2,
  locations: locations.length,
} as const;

async function run() {
  await connect();
  console.log("Seeding Oviyam…");

  await Promise.all([
    User.deleteMany({}),
    Photographer.deleteMany({}),
    Booking.deleteMany({}),
    AlbumOrder.deleteMany({}),
    AlbumPackage.deleteMany({}),
    Location.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
    Session.deleteMany({}),
    Sequence.deleteMany({}),
    ProfileUpdateRequest.deleteMany({}),
    MediaAsset.deleteMany({}),
    EmailMessage.deleteMany({}),
    PhotographerMessage.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash(env.DEMO_PASSWORD, 10);
  const makeUser = (name: string, email: string, role: Role) =>
    User.create({ name, email, role, passwordHash });

  const admin = await makeUser("Oviyam Admin", "admin@oviyam.demo", "admin");
  const designer = await makeUser("Revathi S.", "designer@oviyam.demo", "designer");
  await makeUser("Manoj K.", "designer2@oviyam.demo", "designer");
  const delivery = await makeUser("Arun Prasad", "delivery@oviyam.demo", "delivery");
  const priya = await makeUser("Priya Raman", "customer@oviyam.demo", "customer");
  const sneha = await makeUser("Sneha Murugan", "sneha@oviyam.demo", "customer");
  const deepa = await makeUser("Deepa Krishnan", "deepa@oviyam.demo", "customer");

  const profiles: Record<string, InstanceType<typeof Photographer>> = {};
  const studiosBySlug = new Map<string, any>();

  for (const studio of studios) {
    const email =
      studio.slug === "karthik"
        ? "photographer@oviyam.demo"
        : studio.slug === "divya"
          ? "photographer2@oviyam.demo"
          : `${studio.slug}@oviyam.demo`;
    const user = await makeUser(studio.user, email, "photographer");
    const portfolio = Array.from({ length: 6 }, (_, index) => ({
      id: `pf-${studio.slug}-${index + 1}`,
      url: demoPhoto(`ov-${studio.slug}`, index),
      kind: "portfolio" as const,
      visibility: "public" as const,
      alt: `${studio.business} portfolio ${index + 1}`,
      order: index,
    }));
    const reviewSeed = [
      {
        name: studio.slug === "divya" ? "Anitha & Vignesh" : "Rahul S.",
        rating: 5,
        date: "Sep 2026",
        text: "Caught every small moment without ever getting in the way.",
      },
      {
        name: "Lakshmi M.",
        rating: 4,
        date: "Aug 2026",
        text: "Great communication and delivered the gallery a day early.",
      },
    ];

    const profile = await Photographer.create({
      userId: user._id,
      slug: studio.slug,
      business: studio.business,
      workspaceType: FREELANCE_STUDIOS.has(studio.slug) ? "freelancer" : "studio",
      city: studio.city,
      areas: studio.areas,
      categories: studio.categories,
      experience: studio.experience,
      bio: studio.bio,
      startingPrice: studio.startingPrice,
      nextAvailable: studio.nextAvailable,
      status: studio.status,
      album: { enabled: studio.album[0], canDesign: studio.album[0] && studio.album[1], canPrint: studio.album[0] && studio.album[2] },
      packages: studio.packages.map((pkg, index) => ({ id: `${studio.slug}-p${index + 1}`, ...pkg })),
      portfolio,
      reviews: reviewSeed,
      rating: { avg: studio.rating, count: studio.reviews },
      contactEmail: email,
      phone: `+91 98430 ${String(10000 + studios.indexOf(studio)).slice(-5)}`,
      address: `${12 + studios.indexOf(studio)} Race Course Road, ${studio.city}`,
      references: "Available on request",
      previousAlbums: "Wedding albums delivered in Salem and Namakkal",
      submittedAt: new Date(),
      verifiedAt: studio.status === "verified" ? new Date() : undefined,
      verifiedBy: studio.status === "verified" ? admin._id : undefined,
      verifiedChecks: studio.status === "verified" ? [...VERIFICATION_CHECK_KEYS] : [],
    });
    profiles[studio.slug] = profile;
    studiosBySlug.set(studio.slug, profile);
  }

  await AlbumPackage.insertMany(
    ALBUM_PACKAGES.map((pkg) => ({
      key: pkg.id,
      name: pkg.name,
      pages: pkg.pages,
      photos: pkg.photos,
      size: pkg.size,
      price: pkg.price,
      partnerCost: pkg.partnerCost,
      blurb: pkg.blurb,
      active: true,
    })),
  );

  await Location.insertMany(locations);

  const now = new Date();
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

  const bk1 = await Booking.create({
    code: "BK-1007",
    customerId: priya._id,
    photographerId: (await User.findOne({ email: "photographer@oviyam.demo" }))!._id,
    occasion: "Engagement",
    eventDate: "2026-10-12",
    packageId: "karthik-p1",
    packageName: "Silver day",
    amount: 35000,
    status: "shoot_completed",
    note: "Morning muhurtham at home, 9–11 am.",
    albumPreference: "oviyam",
    timeline: [
      { at: daysAgo(44), label: "Request sent", by: "Priya Raman" },
      { at: daysAgo(43), label: "Photographer accepted", by: "Karthik Viswanathan" },
      { at: daysAgo(30), label: "Shoot completed", by: "Karthik Viswanathan" },
    ],
  });

  const bk2 = await Booking.create({
    code: "BK-1011",
    customerId: priya._id,
    photographerId: (await User.findOne({ email: "photographer2@oviyam.demo" }))!._id,
    occasion: "Maternity",
    eventDate: "2026-11-25",
    packageId: "divya-p1",
    packageName: "Home session",
    amount: 12000,
    status: "requested",
    note: "Prefer a home session with window light.",
    albumPreference: "discuss",
    timeline: [{ at: daysAgo(8), label: "Request sent", by: "Priya Raman" }],
  });

  const bk3 = await Booking.create({
    code: "BK-1004",
    customerId: priya._id,
    photographerId: (await User.findOne({ email: "aperture-tales@oviyam.demo" }))!._id,
    occasion: "Pre-wedding",
    eventDate: "2026-12-02",
    packageId: "aperture-tales-p1",
    packageName: "Wedding day",
    amount: 28000,
    status: "accepted",
    note: "Sunrise set at Yercaud, if possible.",
    albumPreference: "photographer",
    timeline: [
      { at: daysAgo(30), label: "Request sent", by: "Priya Raman" },
      { at: daysAgo(29), label: "Photographer accepted", by: "Arun Prakash" },
    ],
  });

  const bk4 = await Booking.create({
    code: "BK-0981",
    customerId: sneha._id,
    photographerId: (await User.findOne({ email: "little-light@oviyam.demo" }))!._id,
    occasion: "Wedding",
    eventDate: "2026-09-14",
    packageId: "little-light-p1",
    packageName: "First birthday",
    amount: 25000,
    status: "shoot_completed",
    note: "Single-day wedding at Namakkal.",
    albumPreference: "oviyam",
    albumProvider: "oviyam",
    albumStage: "proof_ready",
    timeline: [
      { at: daysAgo(70), label: "Request sent", by: "Sneha Murugan" },
      { at: daysAgo(68), label: "Photographer accepted", by: "Kavya Mohan" },
      { at: daysAgo(58), label: "Shoot completed", by: "Kavya Mohan" },
      { at: daysAgo(50), label: "Oviyam album chosen", by: "Sneha Murugan" },
    ],
  });

  const bk5 = await Booking.create({
    code: "BK-0902",
    customerId: deepa._id,
    photographerId: (await User.findOne({ email: "golden-hour@oviyam.demo" }))!._id,
    occasion: "Wedding",
    eventDate: "2026-08-08",
    packageId: "golden-hour-p2",
    packageName: "Wedding + album",
    amount: 55000,
    status: "shoot_completed",
    note: "Two-day wedding, Salem.",
    albumPreference: "photographer",
    albumProvider: "photographer",
    albumStage: "design_ready",
    timeline: [
      { at: daysAgo(120), label: "Request sent", by: "Deepa Krishnan" },
      { at: daysAgo(118), label: "Photographer accepted", by: "Meera Sundar" },
      { at: daysAgo(100), label: "Shoot completed", by: "Meera Sundar" },
      { at: daysAgo(90), label: "Studio album chosen", by: "Deepa Krishnan" },
    ],
  });

  const proofId = () => String(new Types.ObjectId());

  await AlbumOrder.create({
    code: "ALB-210",
    bookingId: bk4._id,
    customerId: sneha._id,
    photographerId: bk4.photographerId,
    provider: "oviyam",
    packageId: "classic",
    packageName: "Classic",
    packagePrice: 8000,
    pages: 24,
    photosSelected: 34,
    stage: "proof_ready",
    designerId: designer._id,
    printerId: PRINT_PARTNERS[0].id,
    proofs: [
      { id: proofId(), url: demoPhoto("ov-proof-1"), visibility: "private", alt: "Album proof spread 1" },
      { id: proofId(), url: demoPhoto("ov-proof-2"), visibility: "private", alt: "Album proof spread 2" },
    ],
    stageHistory: [
      { stage: "collecting", at: daysAgo(50), by: "customer" },
      { stage: "design_assigned", at: daysAgo(46), by: "Oviyam admin" },
      { stage: "proof_ready", at: daysAgo(2), by: "designer" },
    ],
    revisionNotes: [],
    dueAt: new Date(now.getTime() + 12 * 86_400_000),
  });

  await AlbumOrder.create({
    code: "ALB-211",
    bookingId: bk5._id,
    customerId: deepa._id,
    photographerId: bk5.photographerId,
    provider: "photographer",
    packageName: "Studio album",
    packagePrice: 0,
    pages: 32,
    photosSelected: 48,
    stage: "design_ready",
    proofs: [
      { id: proofId(), url: demoPhoto("ov-proof-3"), visibility: "private", alt: "Studio album spread 1" },
      { id: proofId(), url: demoPhoto("ov-proof-4"), visibility: "private", alt: "Studio album spread 2" },
    ],
    stageHistory: [
      { stage: "requested", at: daysAgo(90), by: "customer" },
      { stage: "accepted", at: daysAgo(89), by: "photographer" },
      { stage: "designing", at: daysAgo(80), by: "photographer" },
      { stage: "design_ready", at: daysAgo(5), by: "photographer" },
    ],
    revisionNotes: [],
  });

  await Sequence.insertMany([
    { key: "booking", value: 20 },
    { key: "album", value: 20 },
    { key: "tracking", value: 3 },
  ]);

  await Notification.create({
    userId: admin._id,
    type: "album.proof_ready",
    title: "Proof ready for a customer review",
    body: "ALB-210 moved to draft proof and is waiting on the customer.",
    link: "/admin/orders",
  });

  // A studio hands the client gallery to Oviyam as a Google Drive link after the shoot.
  bk1.handover = {
    driveUrl: "https://drive.google.com/drive/folders/oviyam-demo-bk-1007",
    note: "Engagement gallery, 240 edited photographs and the raw selects.",
    sharedAt: daysAgo(28),
    sharedBy: "Karthik Viswanathan",
    reviewNote: null,
    confirmedAt: null,
    confirmedBy: null,
  };
  bk1.timeline.push({ at: daysAgo(28), label: "Photos shared with Oviyam", by: "Karthik Viswanathan" });
  await bk1.save();

  const karthikProfile = studiosBySlug.get("karthik");
  if (karthikProfile) {
    await PhotographerMessage.create({
      photographerId: karthikProfile._id,
      senderId: karthikProfile.userId,
      senderRole: "photographer",
      body: "The engagement gallery is in the Drive folder. Tell me if you need the raw files too.",
      readByAdmin: true,
      readByPhotographer: true,
    });
  }

  // Fail loudly if the seed inserts something other than it declares: the printed
  // summary and the documentation both key off SEED_COUNTS.
  const created = {
    studioProfiles: await Photographer.countDocuments(),
    verifiedStudios: await Photographer.countDocuments({ status: "verified" }),
    pendingStudios: await Photographer.countDocuments({ status: "pending" }),
    bookings: await Booking.countDocuments(),
    albumOrders: await AlbumOrder.countDocuments(),
    locations: await Location.countDocuments(),
  };
  const drift = (Object.keys(SEED_COUNTS) as (keyof typeof SEED_COUNTS)[])
    .filter((key) => created[key] !== SEED_COUNTS[key])
    .map((key) => `${key}: declared ${SEED_COUNTS[key]}, created ${created[key]}`);
  if (drift.length > 0) {
    throw new Error(`Seed counts drifted from SEED_COUNTS — ${drift.join("; ")}`);
  }

  console.log(
    `Seeded ${SEED_COUNTS.studioProfiles} studio profiles (${SEED_COUNTS.verifiedStudios} verified, ${SEED_COUNTS.pendingStudios} pending), ${SEED_COUNTS.bookings} bookings, ${SEED_COUNTS.albumOrders} album orders, ${SEED_COUNTS.locations} locations.`,
  );
  console.log(`Demo accounts (password ${env.DEMO_PASSWORD}): customer@oviyam.demo, photographer@oviyam.demo, photographer2@oviyam.demo, admin@oviyam.demo, designer@oviyam.demo, delivery@oviyam.demo`);
  console.log(`Designers available: Revathi S., Manoj K. · Delivery: ${delivery.name}`);
  await disconnect();
  await mongoose.connection.close().catch(() => undefined);
}

// Only seed when run directly (`npm run seed`); importing the module for its data must
// not touch the database.
const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  run().catch(async (error) => {
    console.error("Seed failed:", error);
    await disconnect();
    process.exit(1);
  });
}
