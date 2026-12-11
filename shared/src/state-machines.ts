import {
  ALBUM_STAGE_LABELS,
  OVIYAM_STAGES,
  PHOTOGRAPHER_STAGES,
  type AlbumProvider,
  type AlbumStage,
  type BookingStatus,
  type OviyamStage,
  type PhotographerStage,
  type Role,
} from "./constants";

export interface TransitionDef<S extends string> {
  from: S;
  to: S;
  roles: Role[];
  action: string;
}

/** The booking lifecycle. `shoot_completed` is the only gate to album choice. */
export const BOOKING_TRANSITIONS: TransitionDef<BookingStatus>[] = [
  { from: "requested", to: "accepted", roles: ["photographer"], action: "accept" },
  { from: "requested", to: "declined", roles: ["photographer"], action: "decline" },
  { from: "requested", to: "cancelled", roles: ["customer"], action: "cancel" },
  { from: "accepted", to: "scheduled", roles: ["photographer"], action: "schedule" },
  { from: "accepted", to: "cancelled", roles: ["customer"], action: "cancel" },
  { from: "scheduled", to: "shoot_completed", roles: ["photographer"], action: "complete" },
];

export const OVIYAM_TRANSITIONS: TransitionDef<OviyamStage>[] = [
  { from: "collecting", to: "design_assigned", roles: ["admin"], action: "assign_designer" },
  { from: "design_assigned", to: "proof_ready", roles: ["designer", "admin"], action: "proof" },
  { from: "proof_ready", to: "approved", roles: ["customer"], action: "approve" },
  { from: "proof_ready", to: "revision", roles: ["customer"], action: "revision" },
  { from: "revision", to: "proof_ready", roles: ["designer", "admin"], action: "proof" },
  { from: "approved", to: "printing", roles: ["admin"], action: "print" },
  { from: "printing", to: "quality_check", roles: ["admin"], action: "quality_check" },
  { from: "quality_check", to: "shipping", roles: ["delivery"], action: "ship" },
  { from: "shipping", to: "delivered", roles: ["delivery"], action: "deliver" },
  { from: "delivered", to: "receipt_confirmed", roles: ["customer"], action: "confirm_receipt" },
];

export const PHOTOGRAPHER_TRANSITIONS: TransitionDef<PhotographerStage>[] = [
  { from: "requested", to: "accepted", roles: ["photographer"], action: "accept" },
  { from: "accepted", to: "designing", roles: ["photographer"], action: "design" },
  { from: "designing", to: "design_ready", roles: ["photographer"], action: "proof" },
  { from: "design_ready", to: "approved_for_printing", roles: ["customer"], action: "approve" },
  { from: "design_ready", to: "revision", roles: ["customer"], action: "revision" },
  { from: "revision", to: "design_ready", roles: ["photographer"], action: "proof" },
  { from: "approved_for_printing", to: "printing", roles: ["photographer"], action: "print" },
  { from: "printing", to: "print_received", roles: ["photographer"], action: "print_received" },
  { from: "print_received", to: "final_output", roles: ["photographer"], action: "final_output" },
  { from: "final_output", to: "delivered", roles: ["photographer"], action: "deliver" },
  { from: "delivered", to: "receipt_confirmed", roles: ["customer"], action: "confirm_receipt" },
];

export function albumTransitions(provider: AlbumProvider): TransitionDef<AlbumStage>[] {
  return (provider === "oviyam" ? OVIYAM_TRANSITIONS : PHOTOGRAPHER_TRANSITIONS) as TransitionDef<AlbumStage>[];
}

export function stagesFor(provider: AlbumProvider): readonly AlbumStage[] {
  return provider === "oviyam" ? OVIYAM_STAGES : PHOTOGRAPHER_STAGES;
}

export function findAlbumTransition(
  provider: AlbumProvider,
  from: AlbumStage,
  to: AlbumStage,
): TransitionDef<AlbumStage> | undefined {
  return albumTransitions(provider).find((t) => t.from === from && t.to === to);
}

export function canAlbumTransition(
  provider: AlbumProvider,
  from: AlbumStage,
  to: AlbumStage,
  role: Role,
): boolean {
  const transition = findAlbumTransition(provider, from, to);
  return Boolean(transition && transition.roles.includes(role));
}

export function allowedAlbumActions(
  provider: AlbumProvider,
  from: AlbumStage,
  role: Role,
): TransitionDef<AlbumStage>[] {
  return albumTransitions(provider).filter((t) => t.from === from && t.roles.includes(role));
}

export function findBookingTransition(
  from: BookingStatus,
  to: BookingStatus,
): TransitionDef<BookingStatus> | undefined {
  return BOOKING_TRANSITIONS.find((t) => t.from === from && t.to === to);
}

export interface StageProgress {
  key: AlbumStage;
  label: string;
  done: boolean;
  current: boolean;
}

/** Full journey for a provider, with the current stage marked. */
export function stageProgress(provider: AlbumProvider, current: AlbumStage): StageProgress[] {
  const stages = stagesFor(provider);
  const index = stages.indexOf(current);
  return stages.map((key, i) => ({
    key,
    label: ALBUM_STAGE_LABELS[key],
    done: index > -1 && i < index,
    current: key === current,
  }));
}
