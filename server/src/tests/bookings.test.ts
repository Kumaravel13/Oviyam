import { beforeEach, describe, expect, it } from "vitest";
import {
  agentFor,
  createBooking,
  seedBase,
  type Fixture,
} from "./helpers";
import { Booking } from "../models/Booking";
import { AlbumOrder } from "../models/Album";

let fixture: Fixture;
beforeEach(async () => {
  fixture = await seedBase();
});

const payload = (fixture: Fixture) => ({
  photographerId: fixture.profile1.id,
  occasion: "Wedding",
  eventDate: "2027-02-10",
  packageId: "karthik-p1",
  note: "Morning muhurtham at home.",
  albumPreference: "oviyam",
});

describe("booking lifecycle", () => {
  it("creates a request that the assigned photographer can accept, schedule and complete", async () => {
    const customer = await agentFor(fixture.customer.email);
    const created = await customer.agent.post("/api/bookings").send(payload(fixture)).expect(201);
    expect(created.body.data.status).toBe("requested");
    expect(created.body.data.photographerProfileId ?? created.body.data.photographer.id).toBeTruthy();

    const photographer = await agentFor(fixture.photographerUser.email);
    const accepted = await photographer.agent
      .post(`/api/bookings/${created.body.data.id}/transition`)
      .send({ to: "accepted" })
      .expect(200);
    expect(accepted.body.data.status).toBe("accepted");

    await photographer.agent
      .post(`/api/bookings/${created.body.data.id}/transition`)
      .send({ to: "scheduled" })
      .expect(200);
    const completed = await photographer.agent
      .post(`/api/bookings/${created.body.data.id}/transition`)
      .send({ to: "shoot_completed" })
      .expect(200);
    expect(completed.body.data.status).toBe("shoot_completed");
  });

  it("refuses a customer accepting their own request and another studio acting on it", async () => {
    const customer = await agentFor(fixture.customer.email);
    const created = await customer.agent.post("/api/bookings").send(payload(fixture)).expect(201);
    const id = created.body.data.id;

    await customer.agent.post(`/api/bookings/${id}/transition`).send({ to: "accepted" }).expect(403);

    const other = await agentFor(fixture.photographer2User.email);
    await other.agent.get(`/api/bookings/${id}`).expect(403);
    await other.agent.post(`/api/bookings/${id}/transition`).send({ to: "accepted" }).expect(403);
  });

  it("rejects an illegal booking transition", async () => {
    const customer = await agentFor(fixture.customer.email);
    const created = await customer.agent.post("/api/bookings").send(payload(fixture)).expect(201);

    const photographer = await agentFor(fixture.photographerUser.email);
    const response = await photographer.agent
      .post(`/api/bookings/${created.body.data.id}/transition`)
      .send({ to: "shoot_completed" })
      .expect(409);
    expect(response.body.error.code).toBe("INVALID_TRANSITION");
  });

  it("only lists the signed-in party's bookings", async () => {
    await createBooking(fixture);
    await createBooking(fixture, { customerId: fixture.customer2.id });

    const customer = await agentFor(fixture.customer.email);
    const list = await customer.agent.get("/api/bookings").expect(200);
    expect(list.body.data).toHaveLength(1);

    const other = await agentFor(fixture.customer2.email);
    const otherList = await other.agent.get("/api/bookings").expect(200);
    expect(otherList.body.data).toHaveLength(1);
    expect(otherList.body.data[0].customer.id).not.toBe(list.body.data[0].customer.id);
  });

  it("opens album choice only after the shoot is complete", async () => {
    const request = await createBooking(fixture, { status: "scheduled" });
    const customer = await agentFor(fixture.customer.email);
    await customer.agent
      .post(`/api/bookings/${request._id}/album-choice`)
      .send({ provider: "photographer" })
      .expect(400);
  });

  it("creates a studio album request only for a studio with album capability", async () => {
    const completed = await createBooking(fixture, { status: "shoot_completed" });
    const customer = await agentFor(fixture.customer.email);

    await customer.agent
      .post(`/api/bookings/${completed._id}/album-choice`)
      .send({ provider: "photographer" })
      .expect(201);

    const upgraded = await Booking.findById(completed._id);
    expect(upgraded?.albumProvider).toBe("photographer");
    const order = await AlbumOrder.findOne({ bookingId: completed._id });
    expect(order?.stage).toBe("requested");
  });

  it("refuses a studio album when the studio has not opted in", async () => {
    const booking = await createBooking(fixture, {
      status: "shoot_completed",
      photographerId: fixture.photographer2User.id,
      packageId: "divya-p1",
      packageName: "Home session",
      amount: 12000,
      albumPreference: "photographer",
    });
    const customer = await agentFor(fixture.customer.email);
    await customer.agent
      .post(`/api/bookings/${booking._id}/album-choice`)
      .send({ provider: "photographer" })
      .expect(400);
  });

  it("requires a package for the Oviyam album path and creates a collecting order", async () => {
    const booking = await createBooking(fixture, { status: "shoot_completed" });
    const customer = await agentFor(fixture.customer.email);

    await customer.agent
      .post(`/api/bookings/${booking._id}/album-choice`)
      .send({ provider: "oviyam" })
      .expect(422);

    await customer.agent
      .post(`/api/bookings/${booking._id}/album-choice`)
      .send({ provider: "oviyam", packageId: "classic", photosSelected: 30 })
      .expect(201);

    const order = await AlbumOrder.findOne({ bookingId: booking._id });
    expect(order?.provider).toBe("oviyam");
    expect(order?.stage).toBe("collecting");
    expect(order?.packagePrice).toBe(8000);
  });

  it("refuses a second album choice for the same booking", async () => {
    const booking = await createBooking(fixture, {
      status: "shoot_completed",
      albumProvider: "oviyam",
      albumStage: "collecting",
    });
    const customer = await agentFor(fixture.customer.email);
    await customer.agent
      .post(`/api/bookings/${booking._id}/album-choice`)
      .send({ provider: "oviyam", packageId: "classic" })
      .expect(409);
  });
});
