import { Schema, model, type Types } from "mongoose";
import type { BookingStatus } from "@oviyam/shared";

export interface TimelineEntry {
  at: Date;
  label: string;
  by?: string;
}

/** The Google Drive gallery the studio shares with Oviyam after the shoot. */
export interface BookingHandover {
  driveUrl: string;
  note?: string;
  sharedAt: Date;
  sharedBy: string;
  reviewNote?: string | null;
  confirmedAt?: Date | null;
  confirmedBy?: string | null;
}

export interface IBooking {
  _id: Types.ObjectId;
  code: string;
  customerId: Types.ObjectId;
  photographerId: Types.ObjectId;
  occasion: string;
  eventDate: string;
  packageId: string;
  packageName: string;
  amount: number;
  status: BookingStatus;
  note?: string;
  albumPreference: "discuss" | "oviyam" | "photographer";
  albumProvider?: "oviyam" | "photographer" | null;
  albumStage?: string | null;
  albumReceiptConfirmedAt?: Date | null;
  handover?: BookingHandover | null;
  timeline: TimelineEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export const bookingSchema = new Schema<IBooking>(
  {
    code: { type: String, required: true, unique: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    photographerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    occasion: { type: String, required: true },
    eventDate: { type: String, required: true },
    packageId: { type: String, required: true },
    packageName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["requested", "accepted", "scheduled", "shoot_completed", "declined", "cancelled"],
      default: "requested",
      index: true,
    },
    note: { type: String, maxlength: 1000 },
    albumPreference: {
      type: String,
      enum: ["discuss", "oviyam", "photographer"],
      default: "discuss",
    },
    albumProvider: { type: String, enum: ["oviyam", "photographer", null], default: null },
    albumStage: { type: String, default: null },
    albumReceiptConfirmedAt: { type: Date, default: null },
    handover: {
      type: new Schema<BookingHandover>(
        {
          driveUrl: { type: String, required: true },
          note: String,
          sharedAt: { type: Date, default: Date.now },
          sharedBy: { type: String, required: true },
          reviewNote: { type: String, default: null },
          confirmedAt: { type: Date, default: null },
          confirmedBy: { type: String, default: null },
        },
        { _id: false },
      ),
      default: null,
    },
    timeline: {
      type: [
        new Schema<TimelineEntry>(
          {
            at: { type: Date, default: Date.now },
            label: { type: String, required: true },
            by: String,
          },
          { _id: false },
        ),
      ],
      default: [],
    },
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

bookingSchema.index({ photographerId: 1, status: 1, eventDate: 1 });
bookingSchema.index({ customerId: 1, createdAt: -1 });

export const Booking = model<IBooking>("Booking", bookingSchema);
