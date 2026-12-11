import bcrypt from "bcryptjs";
import request from "supertest";
import { Types } from "mongoose";
import type { Role } from "@oviyam/shared";
import { createApp } from "../app";
import { connect } from "../db";
import { AlbumOrder } from "../models/Album";
import { Booking } from "../models/Booking";
import { Partner } from "../models/Partner";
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
  Session,
} from "../models/Support";
import { User } from "../models/User";

export const app = createApp();
export const password = "Demo@123";

let hashPromise: Promise<string> | null = null;
function hash() {
  hashPromise ??= bcrypt.hash(password, 4);
  return hashPromise;
}

export interface Fixture {
  customer: { id: string; email: string };
  customer2: { id: string; email: string };
  photographerUser: { id: string; email: string };
  photographer2User: { id: string; email: string };
  admin: { id: string; email: string };
  designer: { id: string; email: string };
  designer2: { id: string; email: string };
  delivery: { id: string; email: string };
  delivery2: { id: string; email: string };
  profile1: { id: string; slug: string };
  profile2: { id: string; slug: string };
  packageId: string;
}

export async function resetDatabase() {
  await connect();
  await Promise.all([
    User.deleteMany({}),
    Photographer.deleteMany({}),
    Partner.deleteMany({}),
    Booking.deleteMany({}),
    AlbumOrder.deleteMany({}),
    AlbumPackage.deleteMany({}),
    Location.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
    Session.deleteMany({}),
    ProfileUpdateRequest.deleteMany({}),
    MediaAsset.deleteMany({}),
    EmailMessage.deleteMany({}),
    PhotographerMessage.deleteMany({}),
  ]);
}

export async function seedBase(): Promise<Fixture> {
  await resetDatabase();
  const passwordHash = await hash();
  const make = async (name: string, email: string, role: Role) =>
    User.create({ name, email, role, passwordHash });

  const customer = await make("Priya Raman", "customer@test.demo", "customer");
  const customer2 = await make("Sneha Murugan", "sneha@test.demo", "customer");
  const photographerUser = await make("Karthik Viswanathan", "photographer@test.demo", "photographer");
  const photographer2User = await make("Divya Raghavan", "photographer2@test.demo", "photographer");
  const admin = await make("Oviyam Admin", "admin@test.demo", "admin");
  const designer = await make("Revathi S.", "designer@test.demo", "designer");
  const designer2 = await make("Manoj K.", "designer2@test.demo", "designer");
  const delivery = await make("Arun Prasad", "delivery@test.demo", "delivery");
  const delivery2 = await make("Sathish Kumar", "delivery2@test.demo", "delivery");

  const profile1 = await Photographer.create({
    userId: photographerUser._id,
    slug: "karthik-photography",
    business: "Karthik Photography",
    city: "Salem",
    areas: ["Salem"],
    categories: ["Wedding"],
    experience: 9,
    bio: "Two-photographer candid team working across Salem and Yercaud.",
    startingPrice: 35000,
    nextAvailable: "20 Nov 2026",
    status: "verified",
    album: { enabled: true, canDesign: true, canPrint: true },
    packages: [{ id: "karthik-p1", name: "Silver day", price: 35000, note: "1 day" }],
    reviews: [{ name: "Anitha", rating: 5, date: "Sep 2026", text: "Wonderful." }],
    rating: { avg: 4.8, count: 42 },
  });

  const profile2 = await Photographer.create({
    userId: photographer2User._id,
    slug: "divya-lens",
    business: "Divya Lens Studio",
    city: "Salem",
    areas: ["Salem"],
    categories: ["Baby & maternity"],
    experience: 6,
    bio: "Natural light maternity sessions at home, unhurried and calm.",
    startingPrice: 12000,
    status: "verified",
    album: { enabled: false, canDesign: false, canPrint: false },
    packages: [{ id: "divya-p1", name: "Home session", price: 12000, note: "3 hours" }],
    rating: { avg: 4.9, count: 31 },
  });

  const pkg = await AlbumPackage.create({
    key: "classic",
    name: "Classic",
    pages: 24,
    photos: "30–40 photos",
    size: '10 × 10"',
    price: 8000,
    partnerCost: 5500,
    blurb: "Most chosen",
    active: true,
  });

  return {
    customer: { id: String(customer._id), email: customer.email },
    customer2: { id: String(customer2._id), email: customer2.email },
    photographerUser: { id: String(photographerUser._id), email: photographerUser.email },
    photographer2User: { id: String(photographer2User._id), email: photographer2User.email },
    admin: { id: String(admin._id), email: admin.email },
    designer: { id: String(designer._id), email: designer.email },
    designer2: { id: String(designer2._id), email: designer2.email },
    delivery: { id: String(delivery._id), email: delivery.email },
    delivery2: { id: String(delivery2._id), email: delivery2.email },
    profile1: { id: String(profile1._id), slug: profile1.slug },
    profile2: { id: String(profile2._id), slug: profile2.slug },
    packageId: String(pkg._id),
  };
}

export async function agentFor(email: string) {
  const agent = request.agent(app);
  const response = await agent
    .post("/api/auth/login")
    .send({ email, password })
    .expect(200);
  return { agent, user: response.body.data.user };
}

export async function createBooking(fixture: Fixture, overrides: Record<string, unknown> = {}) {
  const booking = await Booking.create({
    code: `BK-${Math.floor(Math.random() * 9000) + 1000}`,
    customerId: fixture.customer.id,
    photographerId: fixture.photographerUser.id,
    occasion: "Wedding",
    eventDate: "2027-01-15",
    packageId: "karthik-p1",
    packageName: "Silver day",
    amount: 35000,
    status: "requested",
    albumPreference: "discuss",
    timeline: [{ at: new Date(), label: "Request sent", by: "Priya Raman" }],
    ...overrides,
  });
  return booking;
}

export async function createAlbum(
  fixture: Fixture,
  overrides: Record<string, unknown> = {},
) {
  const booking = await createBooking(fixture, {
    status: "shoot_completed",
    albumProvider: "oviyam",
    albumStage: "collecting",
  });
  const order = await AlbumOrder.create({
    code: `ALB-${Math.floor(Math.random() * 9000) + 100}`,
    bookingId: booking._id,
    customerId: fixture.customer.id,
    photographerId: fixture.photographerUser.id,
    provider: "oviyam",
    packageName: "Classic",
    packagePrice: 8000,
    pages: 24,
    photosSelected: 30,
    stage: "collecting",
    stageHistory: [{ stage: "collecting", at: new Date(), by: "customer" }],
    ...overrides,
  });
  return { booking, order };
}

export async function proofAsset(ownerId: string) {
  return MediaAsset.create({
    ownerId,
    kind: "proof",
    driver: "local",
    publicId: `${new Types.ObjectId().toString()}.jpg`,
    url: "/api/media/file/placeholder.jpg",
    visibility: "private",
  });
}
