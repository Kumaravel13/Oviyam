import { Schema, model, type Types } from "mongoose";
import type { WorkspaceType } from "@oviyam/shared";

export interface PortfolioItem {
  id: string;
  url: string;
  publicId?: string;
  kind: "portfolio" | "proof" | "delivery" | "avatar";
  visibility: "public" | "private";
  alt?: string;
  order: number;
}

export interface Review {
  name: string;
  rating: number;
  date: string;
  text: string;
}

export interface PhotographerPackage {
  id: string;
  name: string;
  price: number;
  note: string;
}

export interface IPhotographer {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  slug: string;
  business: string;
  city: string;
  areas: string[];
  categories: string[];
  experience: number;
  bio: string;
  startingPrice: number;
  nextAvailable?: string;
  status: "pending" | "verified" | "rejected";
  workspaceType: WorkspaceType;
  reviewNote?: string;
  verifiedChecks: string[];
  verifiedBy?: Types.ObjectId;
  album: { enabled: boolean; canDesign: boolean; canPrint: boolean };
  packages: PhotographerPackage[];
  portfolio: PortfolioItem[];
  reviews: Review[];
  rating: { avg: number; count: number };
  contactEmail?: string;
  phone?: string;
  address?: string;
  references?: string;
  previousAlbums?: string;
  submittedAt?: Date;
  termsAcceptedAt?: Date;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const portfolioSchema = new Schema<PortfolioItem>(
  {
    id: { type: String, required: true },
    url: { type: String, required: true },
    publicId: String,
    kind: { type: String, enum: ["portfolio", "proof", "delivery", "avatar"], default: "portfolio" },
    visibility: { type: String, enum: ["public", "private"], default: "public" },
    alt: String,
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const reviewSchema = new Schema<Review>(
  {
    name: String,
    rating: Number,
    date: String,
    text: String,
  },
  { _id: false },
);

const packageSchema = new Schema<PhotographerPackage>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    note: { type: String, default: "" },
  },
  { _id: false },
);

export const photographerSchema = new Schema<IPhotographer>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    business: { type: String, required: true, trim: true },
    workspaceType: {
      type: String,
      enum: ["studio", "freelancer"],
      default: "studio",
      index: true,
    },
    city: { type: String, required: true, trim: true },
    areas: { type: [String], default: [] },
    categories: { type: [String], default: [] },
    experience: { type: Number, default: 0 },
    bio: { type: String, default: "" },
    startingPrice: { type: Number, default: 0, index: true },
    nextAvailable: String,
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
      index: true,
    },
    reviewNote: String,
    verifiedChecks: { type: [String], default: [] },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    album: {
      enabled: { type: Boolean, default: false },
      canDesign: { type: Boolean, default: false },
      canPrint: { type: Boolean, default: false },
    },
    packages: { type: [packageSchema], default: [] },
    portfolio: { type: [portfolioSchema], default: [] },
    reviews: { type: [reviewSchema], default: [] },
    rating: {
      avg: { type: Number, default: 0 },
      count: { type: Number, default: 0 },
    },
    contactEmail: String,
    phone: String,
    address: String,
    references: String,
    previousAlbums: String,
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

photographerSchema.index({ status: 1, city: 1 });
photographerSchema.index({ categories: 1 });

export const Photographer = model<IPhotographer>("Photographer", photographerSchema);
