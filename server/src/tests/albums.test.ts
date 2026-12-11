import { beforeEach, describe, expect, it } from "vitest";
import {
  agentFor,
  createAlbum,
  createBooking,
  proofAsset,
  seedBase,
  type Fixture,
} from "./helpers";
import { AlbumOrder } from "../models/Album";
import { Booking } from "../models/Booking";

let fixture: Fixture;
beforeEach(async () => {
  fixture = await seedBase();
});

describe("album fulfilment", () => {
  it("assigns a designer and scopes the order to that designer only", async () => {
    const { order } = await createAlbum(fixture);
    const admin = await agentFor(fixture.admin.email);

    const assigned = await admin.agent
      .post(`/api/albums/${order._id}/assign`)
      .send({ designerId: fixture.designer.id, printerId: "pr1" })
      .expect(200);
    expect(assigned.body.data.stage).toBe("design_assigned");

    const designer = await agentFor(fixture.designer.email);
    const queue = await designer.agent.get("/api/designer/queue").expect(200);
    expect(queue.body.data).toHaveLength(1);

    const otherDesigner = await agentFor(fixture.designer2.email);
    await otherDesigner.agent.get(`/api/albums/${order._id}`).expect(403);
  });

  it("refuses printing before the customer approves the proof", async () => {
    const { order } = await createAlbum(fixture, {
      stage: "proof_ready",
      designerId: fixture.designer.id,
    });
    const admin = await agentFor(fixture.admin.email);

    const response = await admin.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "printing" })
      .expect(409);
    expect(response.body.error.code).toBe("INVALID_TRANSITION");

    const customer = await agentFor(fixture.customer.email);
    await customer.agent.post(`/api/albums/${order._id}/approve`).expect(200);
    await admin.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "printing" })
      .expect(200);
  });

  it("walks the Oviyam path from designer proof to confirmed receipt", async () => {
    const { order, booking } = await createAlbum(fixture);
    const admin = await agentFor(fixture.admin.email);
    const designer = await agentFor(fixture.designer.email);
    const customer = await agentFor(fixture.customer.email);
    const delivery = await agentFor(fixture.delivery.email);

    await admin.agent
      .post(`/api/albums/${order._id}/assign`)
      .send({ designerId: fixture.designer.id })
      .expect(200);

    const asset = await proofAsset(fixture.designer.id);
    const proof = await designer.agent
      .post(`/api/albums/${order._id}/proof`)
      .send({ mediaIds: [String(asset._id)], note: "First draft" })
      .expect(200);
    expect(proof.body.data.stage).toBe("proof_ready");
    expect(proof.body.data.proofs[0].url).toContain("sig=");

    await customer.agent.post(`/api/albums/${order._id}/approve`).expect(200);

    await admin.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "printing" })
      .expect(200);
    await admin.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "quality_check" })
      .expect(200);

    // Receipt cannot be confirmed before delivery.
    await customer.agent.post(`/api/albums/${order._id}/confirm-receipt`).expect(409);

    const shipped = await delivery.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "shipping" })
      .expect(200);
    expect(shipped.body.data.trackingCode).toMatch(/^OVM-/);

    const delivered = await delivery.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "delivered" })
      .expect(200);
    expect(delivered.body.data.deliveredAt).toBeTruthy();
    expect(delivered.body.data.receiptConfirmedAt).toBeNull();

    const confirmed = await customer.agent
      .post(`/api/albums/${order._id}/confirm-receipt`)
      .expect(200);
    expect(confirmed.body.data.stage).toBe("receipt_confirmed");

    const refreshed = await Booking.findById(booking._id);
    expect(refreshed?.albumReceiptConfirmedAt).toBeTruthy();
  });

  it("blocks delivery from skipping quality check", async () => {
    const { order } = await createAlbum(fixture, { stage: "approved" });
    const delivery = await agentFor(fixture.delivery.email);
    // Delivery cannot even reach the order before quality check, let alone ship it.
    await delivery.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "shipping" })
      .expect(403);
  });

  it("keeps other customers out of the album", async () => {
    const { order } = await createAlbum(fixture);
    const other = await agentFor(fixture.customer2.email);
    await other.agent.get(`/api/albums/${order._id}`).expect(403);
    await other.agent.get("/api/albums").expect(200).then((response) => {
      expect(response.body.data).toHaveLength(0);
    });
  });

  it("runs the photographer-managed path with approval before printing", async () => {
    const booking = await createBooking(fixture, {
      status: "shoot_completed",
      albumProvider: "photographer",
      albumStage: "designing",
    });
    const order = await AlbumOrder.create({
      code: "ALB-777",
      bookingId: booking._id,
      customerId: fixture.customer.id,
      photographerId: fixture.photographerUser.id,
      provider: "photographer",
      packageName: "Studio album",
      packagePrice: 0,
      stage: "designing",
      stageHistory: [{ stage: "designing", at: new Date(), by: "photographer" }],
    });

    const photographer = await agentFor(fixture.photographerUser.email);
    const customer = await agentFor(fixture.customer.email);

    const firstProof = await proofAsset(fixture.photographerUser.id);
    await photographer.agent
      .post(`/api/albums/${order._id}/proof`)
      .send({ mediaIds: [String(firstProof._id)] })
      .expect(200);

    await customer.agent
      .post(`/api/albums/${order._id}/revision`)
      .send({ note: "Please lighten the second spread." })
      .expect(200);

    const secondProof = await proofAsset(fixture.photographerUser.id);
    await photographer.agent
      .post(`/api/albums/${order._id}/proof`)
      .send({ mediaIds: [String(secondProof._id)] })
      .expect(200);

    // Printing is refused until the customer approves.
    await photographer.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "printing" })
      .expect(409);

    const approved = await customer.agent.post(`/api/albums/${order._id}/approve`).expect(200);
    expect(approved.body.data.stage).toBe("approved_for_printing");

    for (const to of ["printing", "print_received", "final_output", "delivered"]) {
      await photographer.agent
        .post(`/api/albums/${order._id}/transition`)
        .send({ to })
        .expect(200);
    }

    const confirmed = await customer.agent
      .post(`/api/albums/${order._id}/confirm-receipt`)
      .expect(200);
    expect(confirmed.body.data.stage).toBe("receipt_confirmed");
  });

  it("does not let a designer attach someone else's upload", async () => {
    const { order } = await createAlbum(fixture, {
      stage: "design_assigned",
      designerId: fixture.designer.id,
    });
    const foreign = await proofAsset(fixture.customer.id);
    const designer = await agentFor(fixture.designer.email);
    await designer.agent
      .post(`/api/albums/${order._id}/proof`)
      .send({ mediaIds: [String(foreign._id)] })
      .expect(403);
  });
});
