import { Schema, model, type Types } from "mongoose";
import type { Role } from "@oviyam/shared";

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  phone?: string;
  avatarUrl?: string;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: true },
    role: {
      type: String,
      enum: ["customer", "photographer", "admin", "designer", "delivery", "printer"],
      required: true,
      index: true,
    },
    phone: { type: String, trim: true },
    avatarUrl: { type: String },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        const out = ret as Record<string, unknown>;
        out.id = String(out._id);
        delete out._id;
        delete out.__v;
        delete out.passwordHash;
        return out;
      },
    },
  },
);

export const User = model<IUser>("User", userSchema);

export type PublicUser = Omit<IUser, "passwordHash">;
