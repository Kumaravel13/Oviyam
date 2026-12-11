import { beforeEach, describe, expect, it } from "vitest";
import { DESIGN_CHECKLIST } from "@oviyam/shared";
import { agentFor, createAlbum, seedBase, type Fixture } from "./helpers";
import { AlbumOrder } from "../models/Album";
import { Notification } from "../models/Support";

let fixture: Fixture;
beforeEach(async () => {
  fixture = await seedBase();
});

const designBody = {
  kind: "link",
  url: "https://drive.google.com/drive/folders/design-v1",
  pages: 24,
  note: "First layout of the wedding day.",
  checklist: [...DESIGN_CHECKLIST],
};

async function designOrder(stage = "design_assigned") {
  return createAlbum(fixture, {
    stage,
    designerId: fixture.designer.id,
    printerId: "pr1",
    dueAt: new Date(Date.now() + 3 * 86_400_000),
  });
}

describe("design loop", () => {
  it("sends a version to the admin and keeps it from the customer until it is forwarded", async () => {
    const { order } = await designOrder();
    const designer = await agentFor(fixture.designer.email);
    const customer = await agentFor(fixture.customer.email);

    const sent = await designer.agent
      .post(`/api/albums/${order._id}/design`)
      .send(designBody)
      .expect(200);
    expect(sent.body.data.designs).toHaveLength(1);
    expect(sent.body.data.designs[0]).toMatchObject({ version: 1, pages: 24, status: "sent" });
    // The admin has not seen it yet, so the order cannot move on.
    expect(sent.body.data.stage).toBe("design_assigned");

    const customerView = await customer.agent.get(`/api/albums/${order._id}`).expect(200);
    expect(customerView.body.data.designs).toHaveLength(0);

    const admins = await Notification.find({ type: "album.design_sent" });
    expect(admins.length).toBeGreaterThan(0);
  });

  it("refuses a design without the pre-send checklist", async () => {
    const { order } = await designOrder();
    const designer = await agentFor(fixture.designer.email);
    await designer.agent
      .post(`/api/albums/${order._id}/design`)
      .send({ ...designBody, checklist: [DESIGN_CHECKLIST[0]] })
      .expect(422);
  });

  it("returns a design with a note the designer reads as Admin asked", async () => {
    const { order } = await designOrder();
    const designer = await agentFor(fixture.designer.email);
    const admin = await agentFor(fixture.admin.email);

    await designer.agent.post(`/api/albums/${order._id}/design`).send(designBody).expect(200);

    const returned = await admin.agent
      .post(`/api/albums/${order._id}/design/review`)
      .send({ version: 1, decision: "return", note: "Page 6 is too dark." })
      .expect(200);
    expect(returned.body.data.designs[0]).toMatchObject({
      status: "returned",
      reviewNote: "Page 6 is too dark.",
    });
    expect(returned.body.data.revisionNotes[0]).toMatchObject({
      note: "Page 6 is too dark.",
      source: "admin",
    });
    expect(returned.body.data.stage).toBe("design_assigned");

    const designerNotifications = await Notification.find({ type: "album.design_returned" });
    expect(designerNotifications.length).toBeGreaterThan(0);
  });

  it("requires a note when the admin returns a design", async () => {
    const { order } = await designOrder();
    const designer = await agentFor(fixture.designer.email);
    const admin = await agentFor(fixture.admin.email);

    await designer.agent.post(`/api/albums/${order._id}/design`).send(designBody).expect(200);
    await admin.agent
      .post(`/api/albums/${order._id}/design/review`)
      .send({ version: 1, decision: "return" })
      .expect(422);
  });

  it("forwards v2 to the customer and closes the loop on approval", async () => {
    const { order } = await designOrder();
    const designer = await agentFor(fixture.designer.email);
    const admin = await agentFor(fixture.admin.email);
    const customer = await agentFor(fixture.customer.email);

    await designer.agent.post(`/api/albums/${order._id}/design`).send(designBody).expect(200);
    await admin.agent
      .post(`/api/albums/${order._id}/design/review`)
      .send({ version: 1, decision: "return", note: "Lighten the second spread." })
      .expect(200);

    const second = await designer.agent
      .post(`/api/albums/${order._id}/design`)
      .send({ ...designBody, url: "https://drive.google.com/drive/folders/design-v2" })
      .expect(200);
    expect(second.body.data.designs).toHaveLength(2);
    expect(second.body.data.designs[1].version).toBe(2);

    // A version already reviewed cannot be reviewed twice.
    await admin.agent
      .post(`/api/albums/${order._id}/design/review`)
      .send({ version: 1, decision: "forward" })
      .expect(400);

    const forwarded = await admin.agent
      .post(`/api/albums/${order._id}/design/review`)
      .send({ version: 2, decision: "forward" })
      .expect(200);
    expect(forwarded.body.data.stage).toBe("proof_ready");
    expect(forwarded.body.data.designs[1].status).toBe("forwarded");

    const customerView = await customer.agent.get(`/api/albums/${order._id}`).expect(200);
    expect(customerView.body.data.designs).toHaveLength(1);
    expect(customerView.body.data.designs[0].status).toBe("forwarded");

    const approved = await customer.agent.post(`/api/albums/${order._id}/approve`).expect(200);
    expect(approved.body.data.designs[0].status).toBe("approved");

    const stored = await AlbumOrder.findById(order._id);
    expect(stored?.designs.filter((design) => design.status === "approved")).toHaveLength(1);
  });

  it("stops a second send while one version is with the admin", async () => {
    const { order } = await designOrder();
    const designer = await agentFor(fixture.designer.email);
    await designer.agent.post(`/api/albums/${order._id}/design`).send(designBody).expect(200);
    await designer.agent.post(`/api/albums/${order._id}/design`).send(designBody).expect(400);
  });

  it("records a missing photograph and tells the studio", async () => {
    const { order } = await designOrder();
    const designer = await agentFor(fixture.designer.email);

    const flagged = await designer.agent
      .post(`/api/albums/${order._id}/flag-missing`)
      .send({ note: "Page 6 — the grandmother portrait is not in the folder." })
      .expect(200);
    expect(flagged.body.data.missingFlags).toHaveLength(1);

    const studio = await Notification.find({
      userId: fixture.photographerUser.id,
      type: "album.photos_missing",
    });
    expect(studio).toHaveLength(1);
  });

  it("keeps another designer out of the album", async () => {
    const { order } = await designOrder();
    const other = await agentFor(fixture.designer2.email);
    await other.agent.post(`/api/albums/${order._id}/design`).send(designBody).expect(403);
    await other.agent
      .post(`/api/albums/${order._id}/design/review`)
      .send({ version: 1, decision: "forward" })
      .expect(403);
  });
});

describe("delivery run", () => {
  async function deliveryReady(stage = "quality_check") {
    return createAlbum(fixture, {
      stage,
      designerId: fixture.designer.id,
      printerId: "pr1",
      pages: 24,
    });
  }

  it("shows the door details and the pickup point to the delivery partner", async () => {
    const { order } = await deliveryReady();
    const admin = await agentFor(fixture.admin.email);

    await admin.agent
      .post(`/api/albums/${order._id}/delivery-brief`)
      .send({
        address: "12/3, Bharathi Street, Fairlands, Salem 636016",
        landmark: "Opposite the water tank",
        area: "Fairlands",
        window: "10 am – 1 pm",
        instructions: "Call on arrival.",
        phone: "+91 98430 22110",
      })
      .expect(200);

    const delivery = await agentFor(fixture.delivery.email);
    const queue = await delivery.agent.get("/api/delivery/queue").expect(200);
    expect(queue.body.data).toHaveLength(1);
    const row = queue.body.data[0];
    expect(row.door).toMatchObject({
      name: "Priya Raman",
      address: "12/3, Bharathi Street, Fairlands, Salem 636016",
      landmark: "Opposite the water tank",
      area: "Fairlands",
      window: "10 am – 1 pm",
      instructions: "Call on arrival.",
      phone: "+91 98430 22110",
    });
    expect(row.pickup.name).toBe("Sivakasi Print Works");
  });

  it("moves the album to one partner after pickup and hides it from others", async () => {
    const { order } = await deliveryReady();
    const first = await agentFor(fixture.delivery.email);
    const second = await agentFor(fixture.delivery2.email);

    const shipped = await first.agent
      .post(`/api/albums/${order._id}/transition`)
      .send({ to: "shipping" })
      .expect(200);
    expect(shipped.body.data.trackingCode).toMatch(/^OVM-/);

    const secondQueue = await second.agent.get("/api/delivery/queue").expect(200);
    expect(secondQueue.body.data).toHaveLength(0);
    await second.agent.get(`/api/albums/${order._id}`).expect(403);

    // The other partner cannot record a handover for this album.
    await second.agent
      .post(`/api/albums/${order._id}/deliver`)
      .send({ receiverName: "Lakshmi" })
      .expect(403);
  });

  it("records the receiver name and notifies the customer", async () => {
    const { order } = await deliveryReady();
    const delivery = await agentFor(fixture.delivery.email);
    await delivery.agent.post(`/api/albums/${order._id}/transition`).send({ to: "shipping" }).expect(200);

    await delivery.agent
      .post(`/api/albums/${order._id}/deliver`)
      .send({ receiverName: "" })
      .expect(422);

    const delivered = await delivery.agent
      .post(`/api/albums/${order._id}/deliver`)
      .send({ receiverName: "Lakshmi M.", note: "Handed to the customer's mother." })
      .expect(200);
    expect(delivered.body.data).toMatchObject({
      stage: "delivered",
      receiverName: "Lakshmi M.",
      deliveryNote: "Handed to the customer's mother.",
    });

    const customerNotice = await Notification.find({
      userId: fixture.customer.id,
      type: "album.delivered",
    });
    expect(customerNotice).toHaveLength(1);
  });

  it("records a failed attempt and notifies the admin without moving the stage", async () => {
    const { order } = await deliveryReady();
    const delivery = await agentFor(fixture.delivery.email);
    await delivery.agent.post(`/api/albums/${order._id}/transition`).send({ to: "shipping" }).expect(200);

    const failed = await delivery.agent
      .post(`/api/albums/${order._id}/failed-attempt`)
      .send({ reason: "Nobody at home; the phone was switched off." })
      .expect(200);
    expect(failed.body.data.stage).toBe("shipping");
    expect(failed.body.data.failedAttempt.reason).toContain("Nobody at home");

    const adminNotice = await Notification.find({
      userId: fixture.admin.id,
      type: "album.delivery_failed",
    });
    expect(adminNotice).toHaveLength(1);

    // A failed attempt keeps the order on the road, so it can still be delivered.
    await delivery.agent
      .post(`/api/albums/${order._id}/deliver`)
      .send({ receiverName: "Lakshmi M." })
      .expect(200);
  });

  it("records the advance once the customer approves, and not before", async () => {
    const { order } = await deliveryReady("proof_ready");
    const admin = await agentFor(fixture.admin.email);

    await admin.agent.post(`/api/albums/${order._id}/advance-paid`).expect(400);

    const customer = await agentFor(fixture.customer.email);
    await customer.agent.post(`/api/albums/${order._id}/approve`).expect(200);

    const paid = await admin.agent.post(`/api/albums/${order._id}/advance-paid`).expect(200);
    expect(paid.body.data.advancePaidAt).toBeTruthy();
  });
});
