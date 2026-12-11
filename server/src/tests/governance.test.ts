import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, agentFor, createBooking, seedBase, type Fixture } from "./helpers";
import { Photographer } from "../models/Photographer";

let fixture: Fixture;
beforeEach(async () => {
  fixture = await seedBase();
});

const application = {
  business: "Cauvery Studio",
  workspaceType: "studio" as const,
  address: "42 Fort Road, Salem 636001",
  city: "Salem",
  areas: ["Salem"],
  categories: ["Wedding"],
  experience: 4,
  bio: "Two photographers covering weddings and receptions across Salem with calm, quiet coverage.",
  startingPrice: 22000,
  acceptedTerms: true,
  album: { enabled: true, canDesign: true, canPrint: false },
};

describe("photographer governance", () => {
  it("requires a workspace type and a full address to apply", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Anand Raj", email: "anand@test.demo", password: "supersecret1" })
      .expect(201);

    await agent
      .post("/api/photographers/apply")
      .send({ ...application, workspaceType: undefined })
      .expect(422);
    await agent
      .post("/api/photographers/apply")
      .send({ ...application, address: "" })
      .expect(422);
    await agent
      .post("/api/photographers/apply")
      .send({ ...application, acceptedTerms: false })
      .expect(422);
    await agent
      .post("/api/photographers/apply")
      .send({ ...application, acceptedTerms: undefined })
      .expect(422);

    const applied = await agent.post("/api/photographers/apply").send(application).expect(201);
    expect(applied.body.data.workspaceType).toBe("studio");
  });

  it("publishes a studio only after the admin confirms every detail", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Anand Raj", email: "anand@test.demo", password: "supersecret1" })
      .expect(201);
    const applied = await agent.post("/api/photographers/apply").send(application).expect(201);
    const profileId = applied.body.data.id as string;

    const admin = await agentFor(fixture.admin.email);
    await admin.agent
      .post(`/api/admin/verifications/${profileId}/approve`)
      .send({ checks: ["identity", "address"] })
      .expect(422);

    await admin.agent
      .post(`/api/admin/verifications/${profileId}/approve`)
      .send({ checks: ["identity", "address", "portfolio", "references", "album"] })
      .expect(200);

    const stored = await Photographer.findById(profileId);
    expect(stored?.status).toBe("verified");
    expect(stored?.verifiedChecks).toHaveLength(5);
    expect(String(stored?.verifiedBy)).toBe(fixture.admin.id);
  });

  it("lets a rejected studio correct its details and return to the queue", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Anand Raj", email: "anand@test.demo", password: "supersecret1" })
      .expect(201);
    const applied = await agent.post("/api/photographers/apply").send(application).expect(201);
    const profileId = applied.body.data.id as string;

    const admin = await agentFor(fixture.admin.email);
    await admin.agent
      .post(`/api/admin/verifications/${profileId}/reject`)
      .send({ reason: "The street number is missing from the address." })
      .expect(200);

    const mine = await agent.get("/api/photographers/me").expect(200);
    expect(mine.body.data.status).toBe("rejected");
    expect(mine.body.data.reviewNote).toContain("street number");

    const corrected = await agent
      .post("/api/photographers/apply")
      .send({ ...application, address: "42 Fort Road, near the bus stand, Salem 636001" })
      .expect(200);
    expect(corrected.body.data.status).toBe("pending");

    const queued = await admin.agent.get("/api/admin/verifications").expect(200);
    expect(queued.body.data.some((item: { id: string }) => item.id === profileId)).toBe(true);

    await admin.agent
      .post(`/api/admin/verifications/${profileId}/approve`)
      .send({ checks: ["identity", "address", "portfolio", "references", "album"] })
      .expect(200);

    const stored = await Photographer.findById(profileId);
    expect(stored?.status).toBe("verified");
    expect(stored?.address).toContain("bus stand");
    expect(stored?.reviewNote).toBeUndefined();

    // A live studio is still closed to a second application.
    await agent.post("/api/photographers/apply").send(application).expect(409);
  });

  it("takes a Google Drive handover only from the studio on a completed shoot", async () => {
    const booking = await createBooking(fixture, { status: "scheduled" });
    const studio = await agentFor(fixture.photographerUser.email);
    const otherStudio = await agentFor(fixture.photographer2User.email);
    const driveLink = "https://drive.google.com/drive/folders/oviyam-test-gallery";

    await studio.agent
      .post(`/api/bookings/${booking._id}/handover`)
      .send({ driveUrl: driveLink })
      .expect(400);

    booking.status = "shoot_completed";
    await booking.save();

    await studio.agent
      .post(`/api/bookings/${booking._id}/handover`)
      .send({ driveUrl: "https://example.com/gallery" })
      .expect(422);

    await otherStudio.agent
      .post(`/api/bookings/${booking._id}/handover`)
      .send({ driveUrl: driveLink })
      .expect(403);

    const shared = await studio.agent
      .post(`/api/bookings/${booking._id}/handover`)
      .send({ driveUrl: driveLink, note: "240 edited photographs" })
      .expect(200);
    expect(shared.body.data.handover.driveUrl).toBe(driveLink);

    const customer = await agentFor(fixture.customer.email);
    await customer.agent
      .post(`/api/bookings/${booking._id}/handover/review`)
      .send({})
      .expect(403);

    const admin = await agentFor(fixture.admin.email);
    const reviewed = await admin.agent
      .post(`/api/bookings/${booking._id}/handover/review`)
      .send({ note: "Gallery opened and checked." })
      .expect(200);
    expect(reviewed.body.data.handover.confirmedBy).toBe("Oviyam Admin");
  });

  it("keeps a studio conversation private to that studio and the admins", async () => {
    const studio = await agentFor(fixture.photographerUser.email);
    const otherStudio = await agentFor(fixture.photographer2User.email);
    const admin = await agentFor(fixture.admin.email);

    const sent = await studio.agent
      .post(`/api/threads/${fixture.profile1.id}/messages`)
      .send({ body: "The Drive folder for BK-1007 is ready." })
      .expect(201);
    expect(sent.body.data.messages).toHaveLength(1);

    await otherStudio.agent
      .post(`/api/threads/${fixture.profile1.id}/messages`)
      .send({ body: "Let me read that thread." })
      .expect(403);

    const threads = await admin.agent.get("/api/threads").expect(200);
    const thread = threads.body.data.find(
      (item: { photographerId: string }) => item.photographerId === fixture.profile1.id,
    );
    expect(thread.messages[0].body).toContain("Drive folder");
    expect(thread.unread).toBe(1);

    await admin.agent
      .post(`/api/threads/${fixture.profile1.id}/messages`)
      .send({ body: "Received. We will check the folder today." })
      .expect(201);

    const mine = await studio.agent.get("/api/threads").expect(200);
    expect(mine.body.data[0].messages).toHaveLength(2);

    const customer = await agentFor(fixture.customer.email);
    await customer.agent.get("/api/threads").expect(403);
  });
});
