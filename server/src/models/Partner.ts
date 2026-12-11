import { Schema, model, type Types } from "mongoose";
import type { PartnerKind } from "@oviyam/shared";

/**
 * An album printer or a delivery partner. It joins the same way a studio does:
 * the application waits as `pending` until an administrator confirms every detail.
 */
export interface IPartner {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  kind: PartnerKind;
  business: string;
  address: string;
  city: string;
  areas: string[];
  experience: number;
  phone: string;
  contactEmail?: string;
  services: string[];
  turnaroundDays?: number;
  vehicles: string[];
  deliveriesPerDay?: number;
  notes?: string;
  status: "pending" | "verified" | "rejected";
  reviewNote?: string;
  verifiedChecks: string[];
  verifiedBy?: Types.ObjectId;
  submittedAt?: Date;
  termsAcceptedAt?: Date;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const partnerSchema = new Schema<IPartner>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    kind: { type: String, enum: ["printer", "delivery"], required: true, index: true },
    business: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    areas: { type: [String], default: [] },
    experience: { type: Number, default: 0 },
    phone: { type: String, required: true, trim: true },
    contactEmail: String,
    services: { type: [String], default: [] },
    turnaroundDays: Number,
    vehicles: { type: [String], default: [] },
    deliveriesPerDay: Number,
    notes: String,
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
      index: true,
    },
    reviewNote: String,
    verifiedChecks: { type: [String], default: [] },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    submittedAt: Date,
    termsAcceptedAt: Date,
    verifiedAt: Date,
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

partnerSchema.index({ status: 1, kind: 1 });

export const Partner = model<IPartner>("Partner", partnerSchema);
