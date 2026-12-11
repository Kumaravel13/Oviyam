import { Schema, model, type Types } from "mongoose";

const jsonOptions = {
  toJSON: {
    transform: (_doc: unknown, ret: Record<string, unknown>) => {
      ret.id = String(ret._id);
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  },
};

/* ── Sessions ─────────────────────────────────────────────────────────── */
export interface ISession {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  userAgent?: string;
  ip?: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  createdAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    userAgent: String,
    ip: String,
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Session = model<ISession>("Session", sessionSchema);

/* ── Notifications ────────────────────────────────────────────────────── */
export interface INotification {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  type: string;
  title: string;
  body: string;
  link?: string;
  readAt?: Date | null;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    link: String,
    readAt: { type: Date, default: null },
  },
  { timestamps: true, ...jsonOptions },
);
notificationSchema.index({ userId: 1, readAt: 1 });
export const Notification = model<INotification>("Notification", notificationSchema);

/* ── Audit log ────────────────────────────────────────────────────────── */
export interface IAuditLog {
  _id: Types.ObjectId;
  actorId?: Types.ObjectId | null;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId: string;
  diff?: Record<string, unknown>;
  ip?: string;
  createdAt: Date;
}

const auditSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    actorRole: String,
    action: { type: String, required: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    diff: { type: Schema.Types.Mixed },
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, ...jsonOptions },
);
export const AuditLog = model<IAuditLog>("AuditLog", auditSchema);

/* ── Media ────────────────────────────────────────────────────────────── */
export interface IMediaAsset {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  kind: "portfolio" | "proof" | "delivery" | "avatar";
  driver: "local" | "cloudinary";
  publicId: string;
  url: string;
  width?: number;
  height?: number;
  bytes?: number;
  visibility: "public" | "private";
  createdAt: Date;
}

const mediaSchema = new Schema<IMediaAsset>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: ["portfolio", "proof", "delivery", "avatar"], required: true },
    driver: { type: String, enum: ["local", "cloudinary"], required: true },
    publicId: { type: String, required: true },
    url: { type: String, required: true },
    width: Number,
    height: Number,
    bytes: Number,
    visibility: { type: String, enum: ["public", "private"], default: "public" },
  },
  { timestamps: true, ...jsonOptions },
);
export const MediaAsset = model<IMediaAsset>("MediaAsset", mediaSchema);

/* ── Codes ────────────────────────────────────────────────────────────── */
export interface ISequence {
  key: string;
  value: number;
}
const sequenceSchema = new Schema<ISequence>({
  key: { type: String, required: true, unique: true },
  value: { type: Number, default: 0 },
});
export const Sequence = model<ISequence>("Sequence", sequenceSchema);

/* ── Locations & album packages ───────────────────────────────────────── */
export interface ILocation {
  _id: Types.ObjectId;
  name: string;
  category: string;
  distanceKm: number;
  shootTypes: string[];
  accessNote: string;
  tag: string;
  description: string;
  imageUrl?: string;
}
const locationSchema = new Schema<ILocation>(
  {
    name: { type: String, required: true },
    category: { type: String, required: true },
    distanceKm: { type: Number, default: 0 },
    shootTypes: { type: [String], default: [] },
    accessNote: String,
    tag: { type: String, default: "" },
    description: { type: String, default: "" },
    imageUrl: String,
  },
  { timestamps: true, ...jsonOptions },
);
export const Location = model<ILocation>("Location", locationSchema);

export interface ILocationSuggestion {
  _id: Types.ObjectId;
  photographerId: Types.ObjectId;
  name: string;
  note?: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: Date;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  createdAt: Date;
}
const locationSuggestionSchema = new Schema<ILocationSuggestion>(
  {
    photographerId: { type: Schema.Types.ObjectId, ref: "Photographer", required: true, index: true },
    name: { type: String, required: true, trim: true },
    note: String,
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    submittedAt: { type: Date, default: Date.now },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true, ...jsonOptions },
);
export const LocationSuggestion = model<ILocationSuggestion>(
  "LocationSuggestion",
  locationSuggestionSchema,
);

export interface IAlbumPackage {
  _id: Types.ObjectId;
  key: string;
  name: string;
  pages: number;
  photos: string;
  size: string;
  price: number;
  partnerCost: number;
  blurb: string;
  active: boolean;
}
const albumPackageSchema = new Schema<IAlbumPackage>(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    pages: { type: Number, required: true },
    photos: String,
    size: String,
    price: { type: Number, required: true },
    partnerCost: { type: Number, required: true },
    blurb: String,
    active: { type: Boolean, default: true },
  },
  { timestamps: true, ...jsonOptions },
);
export const AlbumPackage = model<IAlbumPackage>("AlbumPackage", albumPackageSchema);

/* ── Profile update requests ──────────────────────────────────────────── */
export interface IProfileUpdateRequest {
  _id: Types.ObjectId;
  photographerId: Types.ObjectId;
  proposed: Record<string, unknown>;
  changedFields: { field: string; label: string; from: string; to: string }[];
  status: "pending" | "published" | "rejected";
  reviewNote?: string;
  submittedAt: Date;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  createdAt: Date;
}
const profileRequestSchema = new Schema<IProfileUpdateRequest>(
  {
    photographerId: { type: Schema.Types.ObjectId, ref: "Photographer", required: true, index: true },
    proposed: { type: Schema.Types.Mixed, required: true },
    changedFields: { type: [{ field: String, label: String, from: String, to: String }], default: [] },
    status: { type: String, enum: ["pending", "published", "rejected"], default: "pending", index: true },
    reviewNote: String,
    submittedAt: { type: Date, default: Date.now },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true, ...jsonOptions },
);
export const ProfileUpdateRequest = model<IProfileUpdateRequest>(
  "ProfileUpdateRequest",
  profileRequestSchema,
);

/* ── Secure studio ↔ admin messages ───────────────────────────────────── */
/**
 * Messages stay inside Oviyam. The studio and the administrators are the only
 * readers, and the route layer checks the photographer's own profile for every read
 * and write.
 */
export interface IPhotographerMessage {
  _id: Types.ObjectId;
  photographerId: Types.ObjectId;
  senderId: Types.ObjectId;
  senderRole: "photographer" | "admin";
  body: string;
  readByAdmin: boolean;
  readByPhotographer: boolean;
  createdAt: Date;
}

const photographerMessageSchema = new Schema<IPhotographerMessage>(
  {
    photographerId: { type: Schema.Types.ObjectId, ref: "Photographer", required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    senderRole: { type: String, enum: ["photographer", "admin"], required: true },
    body: { type: String, required: true, maxlength: 2000 },
    readByAdmin: { type: Boolean, default: false },
    readByPhotographer: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false }, ...jsonOptions },
);
photographerMessageSchema.index({ photographerId: 1, createdAt: 1 });
export const PhotographerMessage = model<IPhotographerMessage>(
  "PhotographerMessage",
  photographerMessageSchema,
);

/* ── Email outbox ─────────────────────────────────────────────────────── */
export interface IEmailMessage {
  _id: Types.ObjectId;
  to: string;
  subject: string;
  html: string;
  status: "queued" | "sent" | "failed";
  driver: string;
  error?: string;
  createdAt: Date;
}
const emailSchema = new Schema<IEmailMessage>(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    html: { type: String, required: true },
    status: { type: String, enum: ["queued", "sent", "failed"], default: "queued" },
    driver: { type: String, default: "console" },
    error: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, ...jsonOptions },
);
export const EmailMessage = model<IEmailMessage>("EmailMessage", emailSchema);
