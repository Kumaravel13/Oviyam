import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, agentFor, password, seedBase, type Fixture } from "./helpers";

let fixture: Fixture;
beforeEach(async () => {
  fixture = await seedBase();
});

describe("authentication", () => {
  it("registers a customer, restores the session and signs out", async () => {
    const agent = request.agent(app);
    const created = await agent
      .post("/api/auth/register")
      .send({ name: "New Customer", email: "new@test.demo", password: "supersecret1" })
      .expect(201);

    expect(created.body.data.user.role).toBe("customer");

    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.data.user.email).toBe("new@test.demo");

    await agent.post("/api/auth/logout").expect(200);
    await agent.get("/api/auth/me").expect(401);
  });

  it("rejects a duplicate email", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Priya Again", email: fixture.customer.email, password: "supersecret1" })
      .expect(409);
  });

  it("rejects a wrong password and unknown email without leaking which failed", async () => {
    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ email: fixture.customer.email, password: "not-the-password" })
      .expect(401);
    const missing = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@test.demo", password })
      .expect(401);

    expect(wrong.body.error.message).toBe(missing.body.error.message);
  });

  it("requires a session for private reads", async () => {
    await request(app).get("/api/bookings").expect(401);
    await request(app).get("/api/albums").expect(401);
  });

  it("blocks a customer from admin routes and allows the admin", async () => {
    const customer = await agentFor(fixture.customer.email);
    await customer.agent.get("/api/admin/overview").expect(403);

    const admin = await agentFor(fixture.admin.email);
    const overview = await admin.agent.get("/api/admin/overview").expect(200);
    expect(overview.body.data.verifiedPhotographers).toBe(2);
  });

  it("blocks a photographer from the designer queue", async () => {
    const photographer = await agentFor(fixture.photographerUser.email);
    await photographer.agent.get("/api/designer/queue").expect(403);
  });
});
