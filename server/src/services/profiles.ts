import type { HydratedDocument } from "mongoose";
import { WORKSPACE_TYPE_LABELS, type WorkspaceType } from "@oviyam/shared";
import { Photographer, type IPhotographer } from "../models/Photographer";
import { User } from "../models/User";

export type PhotographerDoc = HydratedDocument<IPhotographer>;

export async function profileForUser(userId: string) {
  return Photographer.findOne({ userId }).populate("userId", "name email phone");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export const FIELD_LABELS: Record<string, string> = {
  business: "Studio name",
  workspaceType: "Workspace type",
  city: "City",
  areas: "Service areas",
  categories: "Categories",
  experience: "Experience (years)",
  bio: "Introduction",
  startingPrice: "Starting price",
  nextAvailable: "Next available",
  phone: "Phone",
  contactEmail: "Contact email",
  address: "Studio address",
  "album.enabled": "Offers album services",
  "album.canDesign": "Can design albums",
  "album.canPrint": "Can arrange printing",
};

function display(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ") || "—";
  if (typeof value === "string" && value in WORKSPACE_TYPE_LABELS) {
    return WORKSPACE_TYPE_LABELS[value as WorkspaceType];
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === undefined || value === null || value === "") return "—";
  return String(value);
}

export function albumFlags(album: { enabled?: boolean; canDesign?: boolean; canPrint?: boolean }) {
  const enabled = Boolean(album.enabled);
  return {
    enabled,
    canDesign: enabled && Boolean(album.canDesign),
    canPrint: enabled && Boolean(album.canPrint),
  };
}

export interface ChangedField {
  field: string;
  label: string;
  from: string;
  to: string;
}

export function diffProfile(
  profile: PhotographerDoc,
  proposed: Record<string, unknown>,
): ChangedField[] {
  const current = profile as unknown as Record<string, any>;
  const changes: ChangedField[] = [];

  for (const [key, label] of Object.entries(FIELD_LABELS)) {
    if (key.startsWith("album.")) continue;
    if (!(key in proposed)) continue;
    const next = proposed[key];
    const before = current[key];
    if (JSON.stringify(before ?? null) !== JSON.stringify(next ?? null)) {
      changes.push({ field: key, label, from: display(before), to: display(next) });
    }
  }

  if (proposed.album && typeof proposed.album === "object") {
    const nextAlbum = albumFlags(proposed.album as Record<string, boolean>);
    const beforeAlbum = albumFlags(current.album ?? {});
    for (const flag of ["enabled", "canDesign", "canPrint"] as const) {
      if (beforeAlbum[flag] !== nextAlbum[flag]) {
        changes.push({
          field: `album.${flag}`,
          label: FIELD_LABELS[`album.${flag}`]!,
          from: display(beforeAlbum[flag]),
          to: display(nextAlbum[flag]),
        });
      }
    }
  }

  return changes;
}

export async function applyProposed(
  profile: PhotographerDoc,
  proposed: Record<string, unknown>,
): Promise<void> {
  const simple = [
    "business",
    "workspaceType",
    "city",
    "areas",
    "categories",
    "experience",
    "bio",
    "startingPrice",
    "nextAvailable",
    "phone",
    "contactEmail",
    "address",
  ];
  for (const key of simple) {
    if (key in proposed && proposed[key] !== undefined) {
      (profile as unknown as Record<string, unknown>)[key] = proposed[key];
    }
  }
  if (proposed.album) {
    profile.album = albumFlags(proposed.album as Record<string, boolean>);
  }
  await profile.save();
}

export async function photographerUserIds(): Promise<string[]> {
  const admins = await User.find({ role: "admin", isActive: true }).select("_id");
  return admins.map((user) => String(user._id));
}
