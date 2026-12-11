import type {
  BookingStatus,
  Role,
  AlbumStage,
  AlbumProvider,
  WorkspaceType,
  PartnerKind,
  DesignStatus,
  RevisionSource,
} from "./constants";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string;
  avatarUrl?: string;
}

export interface PackageDto {
  id: string;
  name: string;
  price: number;
  note: string;
}

export interface ReviewDto {
  name: string;
  rating: number;
  date: string;
  text: string;
}

export interface MediaDto {
  id: string;
  url: string;
  kind: "portfolio" | "proof" | "delivery" | "avatar";
  visibility: "public" | "private";
  alt?: string;
  order?: number;
}

export interface PhotographerSummary {
  id: string;
  slug: string;
  name: string;
  business: string;
  city: string;
  areas: string[];
  categories: string[];
  startingPrice: number;
  rating: number;
  reviewsCount: number;
  experience: string;
  nextAvailable?: string | null;
  coverUrl?: string | null;
  status: "pending" | "verified" | "rejected";
  workspaceType: WorkspaceType;
  album: { enabled: boolean; canDesign: boolean; canPrint: boolean };
}

export interface PhotographerDetail extends PhotographerSummary {
  bio: string;
  email?: string;
  phone?: string;
  address?: string;
  packages: PackageDto[];
  portfolio: MediaDto[];
  reviews: ReviewDto[];
}

/** The owner's view of a studio profile: the public detail plus private application notes. */
export interface MyStudioDetail extends PhotographerDetail {
  contactEmail?: string;
  references?: string;
  previousAlbums?: string;
  reviewNote?: string;
}

/** The owner's and admin's view of an album printer or delivery partner. */
export interface PartnerDetailDto {
  id: string;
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
  submittedAt?: string;
  termsAcceptedAt?: string;
  verifiedAt?: string;
  verifiedChecks: string[];
}

/** A pending applicant in the admin partner queue. */
export interface PartnerApplicationDto extends PartnerDetailDto {
  name: string;
  email: string;
}

export interface BookingDto {
  id: string;
  code: string;
  customer: { id: string; name: string; email?: string; phone?: string };
  photographer: { id: string; name: string; business: string; canDesign: boolean };
  occasion: string;
  eventDate: string;
  packageName: string;
  amount: number;
  status: BookingStatus;
  note?: string;
  albumPreference: "discuss" | "oviyam" | "photographer";
  albumProvider?: AlbumProvider | null;
  albumStage?: AlbumStage | null;
  albumReceiptConfirmedAt?: string | null;
  handover?: HandoverDto | null;
  createdAt: string;
  timeline: { at: string; label: string; by?: string }[];
}

/** The Google Drive gallery a studio hands to Oviyam after the shoot. */
export interface HandoverDto {
  driveUrl: string;
  note?: string | null;
  sharedAt: string;
  sharedBy: string;
  reviewNote?: string | null;
  confirmedAt?: string | null;
  confirmedBy?: string | null;
}

/** One numbered design a designer sent to the admin. */
export interface DesignVersionDto {
  version: number;
  kind: "file" | "link";
  url: string;
  pages: number;
  note?: string;
  status: DesignStatus;
  sentAt: string;
  sentBy: string;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
}

/** A photograph the designer could not find in the photo set. */
export interface MissingFlagDto {
  note: string;
  at: string;
  by: string;
}

/** The door details an admin adds for the delivery partner. */
export interface DeliveryBriefDto {
  address: string;
  landmark?: string;
  area?: string;
  window?: string;
  instructions?: string;
  phone?: string;
}

/** Everything a delivery partner needs at the customer's door. */
export interface DeliveryOrderDto extends AlbumOrderDto {
  door: {
    name: string;
    phone?: string | null;
    address?: string | null;
    landmark?: string | null;
    area?: string | null;
    window?: string | null;
    instructions?: string | null;
  };
  pickup: { id?: string; name: string; city?: string; address?: string; phone?: string } | null;
}

export interface AlbumOrderDto {
  id: string;
  code: string;
  bookingId: string;
  customer: { id: string; name: string; email?: string };
  photographer: { id: string; name: string; business: string };
  provider: AlbumProvider;
  packageName: string;
  packagePrice: number;
  pages: number;
  photosSelected: number;
  stage: AlbumStage;
  stageHistory: { stage: AlbumStage; at: string; note?: string; by?: string }[];
  designer?: { id: string; name: string } | null;
  printer?: { id: string; name: string } | null;
  trackingCode?: string | null;
  deliveryProof?: MediaDto | null;
  proofs: MediaDto[];
  revisionNotes: { note: string; at: string; by: string; source: RevisionSource }[];
  designs: DesignVersionDto[];
  missingFlags: MissingFlagDto[];
  deliveryBrief?: DeliveryBriefDto | null;
  advancePaidAt?: string | null;
  customerNote?: string | null;
  receiverName?: string | null;
  deliveryNote?: string | null;
  failedAttempt?: { reason: string; at: string; by: string } | null;
  dueAt?: string | null;
  deliveredAt?: string | null;
  receiptConfirmedAt?: string | null;
  createdAt: string;
}

export interface LocationDto {
  id: string;
  name: string;
  category: string;
  distanceKm: number;
  shootTypes: string[];
  accessNote: string;
  tag: string;
  description: string;
  imageUrl?: string | null;
}

export interface LocationSuggestionDto {
  id: string;
  name: string;
  note?: string;
  studio: string;
  submittedAt: string;
}

export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  body: string;
  link?: string;
  readAt?: string | null;
  createdAt: string;
}

export interface VerificationDto {
  id: string;
  photographerId: string;
  userId: string;
  name: string;
  business: string;
  city: string;
  categories: string[];
  experience: string;
  bio: string;
  email: string;
  phone?: string;
  address?: string;
  references?: string;
  previousAlbums?: string;
  submittedAt: string;
  status: "pending" | "verified" | "rejected";
  workspaceType: WorkspaceType;
  portfolio: MediaDto[];
}

export interface ProfileRequestDto {
  id: string;
  photographerId: string;
  name: string;
  business: string;
  status: "pending" | "published" | "rejected";
  submittedAt: string;
  reviewNote?: string;
  changedFields: { field: string; label: string; from: string; to: string }[];
  proposed: Record<string, unknown>;
}

export interface AdminOverviewDto {
  verifiedPhotographers: number;
  awaitingVerification: number;
  activeBookings: number;
  albumTakeUp: number;
  averageAlbumValue: number;
  attention: { key: string; label: string; count: number; href: string }[];
  economics: { name: string; price: number; partnerCost: number; margin: number }[];
}

export interface MessageDto {
  id: string;
  body: string;
  senderRole: "photographer" | "admin";
  senderName: string;
  at: string;
}

/** One secure conversation between a studio and the Oviyam administrators. */
export interface PhotographerThreadDto {
  photographerId: string;
  business: string;
  name: string;
  status: "pending" | "verified" | "rejected";
  messages: MessageDto[];
  unread: number;
  updatedAt: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
