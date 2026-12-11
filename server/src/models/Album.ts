import { Schema, model, type Types } from "mongoose";
import type { AlbumProvider, AlbumStage, DesignStatus, RevisionSource } from "@oviyam/shared";

export interface AlbumProof {
  id: string;
  url: string;
  publicId?: string;
  visibility: "public" | "private";
  alt?: string;
}

export interface StageEntry {
  stage: AlbumStage;
  at: Date;
  note?: string;
  by?: string;
}

export interface RevisionEntry {
  note: string;
  at: Date;
  by: string;
  source?: RevisionSource;
}

/** One numbered design the designer sent to the admin. */
export interface DesignVersion {
  version: number;
  kind: "file" | "link";
  url: string;
  mediaId?: string;
  pages: number;
  note?: string;
  status: DesignStatus;
  sentAt: Date;
  sentBy: string;
  reviewNote?: string | null;
  reviewedAt?: Date | null;
  reviewedBy?: string | null;
}

export interface MissingFlag {
  note: string;
  at: Date;
  by: string;
}

/** The door details an admin adds for the delivery partner. */
export interface DeliveryBrief {
  address: string;
  landmark?: string;
  area?: string;
  window?: string;
  instructions?: string;
  phone?: string;
}

export interface FailedAttempt {
  reason: string;
  at: Date;
  by: string;
}

export interface IAlbumOrder {
  _id: Types.ObjectId;
  code: string;
  bookingId: Types.ObjectId;
  customerId: Types.ObjectId;
  photographerId: Types.ObjectId;
  provider: AlbumProvider;
  packageId?: string;
  packageName: string;
  packagePrice: number;
  pages: number;
  photosSelected: number;
  stage: AlbumStage;
  designerId?: Types.ObjectId | null;
  printerId?: string | null;
  deliveryId?: Types.ObjectId | null;
  trackingCode?: string | null;
  deliveryProof?: AlbumProof | null;
  proofs: AlbumProof[];
  revisionNotes: RevisionEntry[];
  designs: DesignVersion[];
  missingFlags: MissingFlag[];
  deliveryBrief?: DeliveryBrief | null;
  advancePaidAt?: Date | null;
  receiverName?: string | null;
  deliveryNote?: string | null;
  failedAttempt?: FailedAttempt | null;
  stageHistory: StageEntry[];
  dueAt?: Date | null;
  deliveredAt?: Date | null;
  receiptConfirmedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const proofSchema = new Schema<AlbumProof>(
  {
    id: { type: String, required: true },
    url: { type: String, required: true },
    publicId: String,
    visibility: { type: String, enum: ["public", "private"], default: "private" },
    alt: String,
  },
  { _id: false },
);

export const albumOrderSchema = new Schema<IAlbumOrder>(
  {
    code: { type: String, required: true, unique: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking", required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    photographerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    provider: { type: String, enum: ["oviyam", "photographer"], required: true },
    packageId: String,
    packageName: { type: String, required: true },
    packagePrice: { type: Number, default: 0 },
    pages: { type: Number, default: 0 },
    photosSelected: { type: Number, default: 0 },
    stage: { type: String, required: true, index: true },
    designerId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    printerId: { type: String, default: null },
    deliveryId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    trackingCode: { type: String, default: null },
    deliveryProof: { type: proofSchema, default: null },
    proofs: { type: [proofSchema], default: [] },
    revisionNotes: {
      type: [
        new Schema<RevisionEntry>(
          {
            note: { type: String, required: true },
            at: { type: Date, default: Date.now },
            by: { type: String, required: true },
            source: { type: String, enum: ["customer", "admin"], default: "customer" },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    designs: {
      type: [
        new Schema<DesignVersion>(
          {
            version: { type: Number, required: true },
            kind: { type: String, enum: ["file", "link"], required: true },
            url: { type: String, required: true },
            mediaId: String,
            pages: { type: Number, default: 0 },
            note: String,
            status: {
              type: String,
              enum: ["sent", "returned", "forwarded", "approved"],
              default: "sent",
            },
            sentAt: { type: Date, default: Date.now },
            sentBy: { type: String, required: true },
            reviewNote: { type: String, default: null },
            reviewedAt: { type: Date, default: null },
            reviewedBy: { type: String, default: null },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    missingFlags: {
      type: [
        new Schema<MissingFlag>(
          {
            note: { type: String, required: true },
            at: { type: Date, default: Date.now },
            by: { type: String, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    deliveryBrief: {
      type: new Schema<DeliveryBrief>(
        {
          address: { type: String, required: true },
          landmark: String,
          area: String,
          window: String,
          instructions: String,
          phone: String,
        },
        { _id: false },
      ),
      default: null,
    },
    advancePaidAt: { type: Date, default: null },
    receiverName: { type: String, default: null },
    deliveryNote: { type: String, default: null },
    failedAttempt: {
      type: new Schema<FailedAttempt>(
        {
          reason: { type: String, required: true },
          at: { type: Date, default: Date.now },
          by: { type: String, required: true },
        },
        { _id: false },
      ),
      default: null,
    },
    stageHistory: {
      type: [
        new Schema<StageEntry>(
          {
            stage: { type: String, required: true },
            at: { type: Date, default: Date.now },
            note: String,
            by: String,
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    dueAt: Date,
    deliveredAt: Date,
    receiptConfirmedAt: Date,
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        const out = ret as Record<string, unknown>;
        out.id = String(out._id);
        delete out._id;
        delete out.__v;
        return out;
      },
    },
  },
);

albumOrderSchema.index({ designerId: 1, stage: 1 });
albumOrderSchema.index({ stage: 1, createdAt: -1 });

export const AlbumOrder = model<IAlbumOrder>("AlbumOrder", albumOrderSchema);
