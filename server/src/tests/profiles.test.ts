import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, agentFor, seedBase, type Fixture } from "./helpers";
import { Photographer } from "../models/Photographer";
import { User } from "../models/User";

let fixture: Fixture;
beforeEach(async () => {
  fixture = await seedBase();
});

const updatedBio =
  "Updated studio introduction with a longer, calmer description of how we work on the day.";

describe("photographer profiles", () => {
  it("hides pending studios from discovery and their detail page", async () => {
    const user = await User.create({
      name: "Aravind Selvam",
      email: "pending@test.demo",
      role: "photographer",
      passwordHash: "x",
    });
    await Photographer.create({
      userId: user._id,
      slug: "aravind-clicks",
      business: "Aravind Clicks",
      city: "Salem",
      areas: ["Salem"],
      categories: ["Events"],
      experience: 2,
      bio: "Event coverage with one assistant and same-week previews.",
      startingPrice: 10000,
      status: "pending",
      packages: [{ id: "p1", name: "Event half day", price: 10000, note: "" }],
    });

    const list = await request(app).get("/api/photographers?q=Aravind").expect(200);
    expect(list.body.data).toHaveLength(0);
    await request(app).get("/api/photographers/aravind-clicks").expect(404);
  });

  it("accepts a photographer application as pending", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Nivetha Devi", email: "nivetha@test.demo", password: "supersecret1" })
      .expect(201);

    const applied = await agent
      .post("/api/photographers/apply")
      .send({
        business: "Moonlight Frames",
        workspaceType: "freelancer",
        address: "18 Cauvery Street, Erode 638001",
        city: "Erode",
        areas: ["Erode", "Salem"],
        categories: ["Pre-wedding"],
        experience: 3,
        bio: "Night and low-light couple portraits along the Cauvery, quietly and carefully made.",
        startingPrice: 14000,
        acceptedTerms: true,
        album: { enabled: false, canDesign: false, canPrint: false },
      })
      .expect(201);

    expect(applied.body.data.status).toBe("pending");
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.data.user.role).toBe("photographer");

    const admin = await agentFor(fixture.admin.email);
    const queue = await admin.agent.get("/api/admin/verifications").expect(200);
    expect(queue.body.data.some((item: any) => item.business === "Moonlight Frames")).toBe(true);
  });

  it("refuses studio applications from staff and partner accounts", async () => {
    const designer = await agentFor(fixture.designer.email);
    const payload = {
      business: "Kaveri Frames",
      workspaceType: "studio",
      address: "9 Omalur Main Road, Salem 636009",
      city: "Salem",
      areas: ["Salem"],
      categories: ["Wedding"],
      experience: 5,
      bio: "Warm documentary coverage for families in Attur and Salem, on natural light.",
      startingPrice: 28000,
      acceptedTerms: true,
      album: { enabled: true, canDesign: true, canPrint: false },
    };

    await designer.agent.post("/api/photographers/apply").send(payload).expect(403);

    const me = await designer.agent.get("/api/auth/me").expect(200);
    expect(me.body.data.user.role).toBe("designer");
    expect(await Photographer.countDocuments({ userId: fixture.designer.id })).toBe(0);
  });

  it("keeps proposed profile changes private until an admin publishes them", async () => {
    const photographer = await agentFor(fixture.photographerUser.email);
    const submitted = await photographer.agent
      .post("/api/photographers/me/update-request")
      .send({
        bio: updatedBio,
        album: { enabled: true, canDesign: true, canPrint: false },
      })
      .expect(201);

    expect(submitted.body.data.changedFields.map((f: any) => f.field)).toEqual(
      expect.arrayContaining(["bio", "album.canPrint"]),
    );

    const before = await request(app).get("/api/photographers/karthik-photography").expect(200);
    expect(before.body.data.bio).not.toBe(updatedBio);
    expect(before.body.data.album.canPrint).toBe(true);

    const admin = await agentFor(fixture.admin.email);
    const queue = await admin.agent.get("/api/admin/profile-requests").expect(200);
    expect(queue.body.data).toHaveLength(1);
    expect(queue.body.data[0].changedFields.length).toBeGreaterThan(0);

    await admin.agent
      .post(`/api/admin/profile-requests/${queue.body.data[0].id}/publish`)
      .expect(200);

    const after = await request(app).get("/api/photographers/karthik-photography").expect(200);
    expect(after.body.data.bio).toBe(updatedBio);
    expect(after.body.data.album.canPrint).toBe(false);
  });

  it("requires a reason to reject and leaves the public profile untouched", async () => {
    const photographer = await agentFor(fixture.photographerUser.email);
    await photographer.agent
      .post("/api/photographers/me/update-request")
      .send({ bio: updatedBio })
      .expect(201);

    const admin = await agentFor(fixture.admin.email);
    const queue = await admin.agent.get("/api/admin/profile-requests").expect(200);
    const id = queue.body.data[0].id;

    await admin.agent.post(`/api/admin/profile-requests/${id}/reject`).send({}).expect(422);
    await admin.agent
      .post(`/api/admin/profile-requests/${id}/reject`)
      .send({ reason: "Please add a service area before changing the introduction." })
      .expect(200);

    const publicProfile = await request(app)
      .get("/api/photographers/karthik-photography")
      .expect(200);
    expect(publicProfile.body.data.bio).not.toBe(updatedBio);

    const mine = await photographer.agent.get("/api/photographers/me/update-requests").expect(200);
    expect(mine.body.data[0].status).toBe("rejected");
    expect(mine.body.data[0].reviewNote).toContain("service area");
  });

  it("saves packages and availability immediately", async () => {
    const photographer = await agentFor(fixture.photographerUser.email);
    const added = await photographer.agent
      .post("/api/photographers/me/packages")
      .send({ name: "Gold two days", price: 60000, note: "2 days · 350 photos" })
      .expect(201);
    expect(added.body.data.packages).toHaveLength(2);

    const removed = await photographer.agent
      .delete(`/api/photographers/me/packages/${added.body.data.packages[1].id}`)
      .expect(200);
    expect(removed.body.data.packages).toHaveLength(1);

    const availability = await photographer.agent
      .patch("/api/photographers/me/availability")
      .send({ nextAvailable: "5 Dec 2026" })
      .expect(200);
    expect(availability.body.data.nextAvailable).toBe("5 Dec 2026");
  });

  it("returns the signed-in photographer's own studio, not another's", async () => {
    const other = await agentFor(fixture.photographer2User.email);
    const me = await other.agent.get("/api/photographers/me").expect(200);
    expect(me.body.data.slug).toBe("divya-lens");
  });
});
