import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, agentFor, seedBase, type Fixture } from "./helpers";
import { Partner } from "../models/Partner";
import { User } from "../models/User";

let fixture: Fixture;
beforeEach(async () => {
  fixture = await seedBase();
});

const printerApplication = {
  kind: "printer" as const,
  business: "Sivakasi Print Works",
  address: "14 Press Street, Sivakasi 626123",
  city: "Salem",
  areas: ["Salem"],
  experience: 12,
  phone: "9876543210",
  services: ["album_print", "canvas"],
  turnaroundDays: 6,
  acceptedTerms: true,
};

const deliveryApplication = {
  kind: "delivery" as const,
  business: "Arun Express",
  address: "7 Bazaar Road, Salem 636001",
  city: "Salem",
  areas: ["Salem"],
  experience: 3,
  phone: "9876500011",
  vehicles: ["bike", "van"],
  deliveriesPerDay: 8,
  acceptedTerms: true,
};

describe("partner applications", () => {
  it("requires the terms, then takes a printer into the queue", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Siva Kumar", email: "siva@test.demo", password: "supersecret1" })
      .expect(201);

    await agent
      .post("/api/partners/apply")
      .send({ ...printerApplication, acceptedTerms: false })
      .expect(422);
    await agent
      .post("/api/partners/apply")
      .send({ ...printerApplication, services: [] })
      .expect(422);

    const applied = await agent.post("/api/partners/apply").send(printerApplication).expect(201);
    expect(applied.body.data.status).toBe("pending");
    expect(applied.body.data.turnaroundDays).toBe(6);

    const me = await agent.get("/api/partners/me").expect(200);
    expect(me.body.data.kind).toBe("printer");

    const user = await User.findOne({ email: "siva@test.demo" });
    expect(user?.role).toBe("printer");

    // The queue shows the printer and nothing is live before every check.
    const admin = await agentFor(fixture.admin.email);
    const queue = await admin.agent.get("/api/admin/partner-applications").expect(200);
    const queued = queue.body.data.find((item: { id: string }) => item.id === applied.body.data.id);
    expect(queued.kind).toBe("printer");
    expect(queued.name).toBe("Siva Kumar");

    await admin.agent
      .post(`/api/admin/partner-applications/${applied.body.data.id}/approve`)
      .send({ checks: ["identity"] })
      .expect(400);
    await admin.agent
      .post(`/api/admin/partner-applications/${applied.body.data.id}/approve`)
      .send({ checks: ["identity", "address", "equipment", "capacity"] })
      .expect(200);

    const stored = await Partner.findById(applied.body.data.id);
    expect(stored?.status).toBe("verified");
    expect(stored?.verifiedChecks).toHaveLength(4);
  });

  it("refuses a staff account and lets a rejected delivery partner resubmit", async () => {
    const studio = await agentFor(fixture.photographerUser.email);
    await studio.agent.post("/api/partners/apply").send(deliveryApplication).expect(403);

    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Arun Prasad", email: "arun@test.demo", password: "supersecret1" })
      .expect(201);
    const applied = await agent.post("/api/partners/apply").send(deliveryApplication).expect(201);
    const partnerId = applied.body.data.id as string;

    const user = await User.findOne({ email: "arun@test.demo" });
    expect(user?.role).toBe("delivery");

    const admin = await agentFor(fixture.admin.email);
    await admin.agent
      .post(`/api/admin/partner-applications/${partnerId}/reject`)
      .send({ reason: "The base address has no door number." })
      .expect(200);

    const mine = await agent.get("/api/partners/me").expect(200);
    expect(mine.body.data.status).toBe("rejected");
    expect(mine.body.data.reviewNote).toContain("door number");

    const corrected = await agent
      .post("/api/partners/apply")
      .send({ ...deliveryApplication, address: "7/2 Bazaar Road, near the clock tower, Salem 636001" })
      .expect(200);
    expect(corrected.body.data.status).toBe("pending");
    // The kind stays fixed on a resubmission.
    expect(corrected.body.data.kind).toBe("delivery");

    const queue = await admin.agent.get("/api/admin/partner-applications").expect(200);
    expect(queue.body.data.some((item: { id: string }) => item.id === partnerId)).toBe(true);

    await admin.agent
      .post(`/api/admin/partner-applications/${partnerId}/approve`)
      .send({ checks: ["identity", "address", "vehicle", "coverage"] })
      .expect(200);

    const stored = await Partner.findById(partnerId);
    expect(stored?.status).toBe("verified");
    expect(stored?.reviewNote).toBeUndefined();

    // A verified partner does not apply again.
    await agent.post("/api/partners/apply").send(deliveryApplication).expect(409);
  });
});
