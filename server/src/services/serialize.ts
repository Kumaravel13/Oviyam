import type {
  AlbumOrderDto,
  BookingDto,
  DeliveryOrderDto,
  DesignVersionDto,
  HandoverDto,
  MediaDto,
  MessageDto,
  MyStudioDetail,
  PartnerApplicationDto,
  PartnerDetailDto,
  PhotographerDetail,
  PhotographerSummary,
  PhotographerThreadDto,
} from "@oviyam/shared";
import type { IAlbumOrder } from "../models/Album";
import type { IBooking } from "../models/Booking";
import type { IPartner } from "../models/Partner";
import type { IPhotographer } from "../models/Photographer";
import type { IMediaAsset } from "../models/Support";

type AnyDoc = Record<string, any>;

function mediaOf(items: AnyDoc[] | undefined, kind: MediaDto["kind"], visibility: MediaDto["visibility"] = "public"): MediaDto[] {
  return (items ?? []).map((item, index) => ({
    id: item.id ?? String(item._id ?? index),
    url: item.url,
    kind,
    visibility: (item.visibility as MediaDto["visibility"]) ?? visibility,
    alt: item.alt,
    order: item.order ?? index,
  }));
}

export function partnerDetail(partner: IPartner): PartnerDetailDto {
  const doc = partner as unknown as AnyDoc;
  return {
    id: String(doc._id),
    kind: doc.kind,
    business: doc.business,
    address: doc.address,
    city: doc.city,
    areas: doc.areas ?? [],
    experience: doc.experience ?? 0,
    phone: doc.phone,
    contactEmail: doc.contactEmail,
    services: doc.services ?? [],
    turnaroundDays: doc.turnaroundDays ?? undefined,
    vehicles: doc.vehicles ?? [],
    deliveriesPerDay: doc.deliveriesPerDay ?? undefined,
    notes: doc.notes,
    status: doc.status,
    reviewNote: doc.reviewNote,
    submittedAt: doc.submittedAt?.toISOString(),
    termsAcceptedAt: doc.termsAcceptedAt?.toISOString(),
    verifiedAt: doc.verifiedAt?.toISOString(),
    verifiedChecks: doc.verifiedChecks ?? [],
  };
}

/** A pending applicant, with the account name and email for the admin queue. */
export function partnerApplication(partner: IPartner): PartnerApplicationDto {
  const doc = partner as unknown as AnyDoc;
  // The admin query populates `userId`, so the account sits on that field.
  const account = doc.userId as { name?: string; email?: string } | null;
  return {
    ...partnerDetail(partner),
    name: account?.name ?? "Partner",
    email: account?.email ?? doc.contactEmail ?? "",
  };
}

export function photographerSummary(profile: IPhotographer): PhotographerSummary {
  const doc = profile as unknown as AnyDoc;
  const portfolio = mediaOf(doc.portfolio, "portfolio");
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.user?.name ?? doc.business,
    business: doc.business,
    city: doc.city,
    areas: doc.areas ?? [],
    categories: doc.categories ?? [],
    startingPrice: doc.startingPrice ?? 0,
    rating: doc.rating?.avg ?? 0,
    reviewsCount: doc.rating?.count ?? doc.reviews?.length ?? 0,
    experience: `${doc.experience ?? 0} years`,
    nextAvailable: doc.nextAvailable ?? null,
    coverUrl: portfolio[0]?.url ?? null,
    status: doc.status,
    workspaceType: doc.workspaceType ?? "studio",
    album: {
      enabled: Boolean(doc.album?.enabled),
      canDesign: Boolean(doc.album?.canDesign),
      canPrint: Boolean(doc.album?.canPrint),
    },
  };
}

export function photographerDetail(profile: IPhotographer): PhotographerDetail {
  const doc = profile as unknown as AnyDoc;
  return {
    ...photographerSummary(profile),
    bio: doc.bio ?? "",
    email: doc.user?.email ?? doc.contactEmail,
    phone: doc.phone,
    address: doc.address,
    packages: (doc.packages ?? []).map((p: AnyDoc) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      note: p.note ?? "",
    })),
    portfolio: mediaOf(doc.portfolio, "portfolio"),
    reviews: (doc.reviews ?? []).map((r: AnyDoc) => ({
      name: r.name,
      rating: r.rating,
      date: r.date,
      text: r.text,
    })),
  };
}

/** Owner-only detail. The rejection reason and application notes never go to customers. */
export function myStudioDetail(profile: IPhotographer): MyStudioDetail {
  const doc = profile as unknown as AnyDoc;
  return {
    ...photographerDetail(profile),
    contactEmail: doc.contactEmail,
    references: doc.references,
    previousAlbums: doc.previousAlbums,
    reviewNote: doc.reviewNote,
  };
}

export function bookingDto(booking: IBooking): BookingDto {
  const doc = booking as unknown as AnyDoc;
  const customer: AnyDoc = doc.customerId?.name ? doc.customerId : {};
  const photographer: AnyDoc = doc.photographerId?.name ? doc.photographerId : {};
  return {
    id: String(doc._id),
    code: doc.code,
    customer: {
      id: String(customer._id ?? doc.customerId),
      name: customer.name ?? "Customer",
      email: customer.email,
      phone: customer.phone,
    },
    photographer: {
      id: String(doc.photographerProfile?._id ?? photographer._id ?? doc.photographerId),
      name: photographer.name ?? "Photographer",
      business: doc.photographerProfile?.business ?? "",
      canDesign: Boolean(doc.photographerProfile?.album?.canDesign || doc.photographerProfile?.album?.canPrint),
    },
    occasion: doc.occasion,
    eventDate: doc.eventDate,
    packageName: doc.packageName,
    amount: doc.amount,
    status: doc.status,
    note: doc.note,
    albumPreference: doc.albumPreference,
    albumProvider: doc.albumProvider ?? null,
    albumStage: doc.albumStage ?? null,
    albumReceiptConfirmedAt: doc.albumReceiptConfirmedAt
      ? new Date(doc.albumReceiptConfirmedAt).toISOString()
      : null,
    handover: handoverDto(doc.handover),
    createdAt: new Date(doc.createdAt).toISOString(),
    timeline: (doc.timeline ?? []).map((entry: AnyDoc) => ({
      at: new Date(entry.at).toISOString(),
      label: entry.label,
      by: entry.by,
    })),
  };
}

function handoverDto(handover: AnyDoc | null | undefined): HandoverDto | null {
  if (!handover?.driveUrl) return null;
  return {
    driveUrl: handover.driveUrl,
    note: handover.note ?? null,
    sharedAt: new Date(handover.sharedAt ?? Date.now()).toISOString(),
    sharedBy: handover.sharedBy ?? "Studio",
    reviewNote: handover.reviewNote ?? null,
    confirmedAt: handover.confirmedAt ? new Date(handover.confirmedAt).toISOString() : null,
    confirmedBy: handover.confirmedBy ?? null,
  };
}

/** One studio's secure conversation, as seen by the studio or by an admin. */
export function photographerThreadDto(
  profile: IPhotographer,
  messages: AnyDoc[],
  viewer: "admin" | "photographer",
): PhotographerThreadDto {
  const doc = profile as unknown as AnyDoc;
  const mapped: MessageDto[] = messages.map((message) => ({
    id: String(message._id ?? message.id),
    body: message.body,
    senderRole: message.senderRole,
    senderName:
      message.senderId?.name ?? (message.senderRole === "admin" ? "Oviyam admin" : doc.business),
    at: new Date(message.createdAt).toISOString(),
  }));
  const unread = messages.filter((message) =>
    viewer === "admin"
      ? message.senderRole === "photographer" && !message.readByAdmin
      : message.senderRole === "admin" && !message.readByPhotographer,
  ).length;

  return {
    photographerId: String(doc._id),
    business: doc.business,
    name: doc.userId?.name ?? doc.business,
    status: doc.status,
    messages: mapped,
    unread,
    updatedAt: mapped.at(-1)?.at ?? new Date(doc.createdAt).toISOString(),
  };
}

function designVersionDto(design: AnyDoc): DesignVersionDto {
  return {
    version: design.version,
    kind: design.kind ?? "link",
    url: design.url,
    pages: design.pages ?? 0,
    note: design.note,
    status: design.status ?? "sent",
    sentAt: new Date(design.sentAt ?? Date.now()).toISOString(),
    sentBy: design.sentBy ?? "Designer",
    reviewNote: design.reviewNote ?? null,
    reviewedAt: design.reviewedAt ? new Date(design.reviewedAt).toISOString() : null,
    reviewedBy: design.reviewedBy ?? null,
  };
}

/** The delivery partner's view: the album plus everything needed at the door. */
export function deliveryOrderDto(
  order: IAlbumOrder,
  pickup: { id?: string; name: string; city?: string; address?: string; phone?: string } | null,
): DeliveryOrderDto {
  const base = albumDto(order);
  const doc = order as unknown as AnyDoc;
  const customer: AnyDoc = doc.customerId?.name ? doc.customerId : {};
  const brief: AnyDoc = doc.deliveryBrief ?? {};
  return {
    ...base,
    door: {
      name: base.customer.name,
      phone: brief.phone ?? customer.phone ?? null,
      address: brief.address ?? null,
      landmark: brief.landmark ?? null,
      area: brief.area ?? null,
      window: brief.window ?? null,
      instructions: brief.instructions ?? null,
    },
    pickup,
  };
}

export function albumDto(order: IAlbumOrder): AlbumOrderDto {
  const doc = order as unknown as AnyDoc;
  const customer: AnyDoc = doc.customerId?.name ? doc.customerId : {};
  const photographer: AnyDoc = doc.photographerId?.name ? doc.photographerId : {};
  const designer: AnyDoc | null = doc.designerId?.name ? doc.designerId : null;
  return {
    id: String(doc._id),
    code: doc.code,
    bookingId: String(doc.bookingId?._id ?? doc.bookingId),
    customer: {
      id: String(customer._id ?? doc.customerId),
      name: customer.name ?? "Customer",
      email: customer.email,
    },
    photographer: {
      id: String(doc.photographerProfile?._id ?? photographer._id ?? doc.photographerId),
      name: photographer.name ?? "Photographer",
      business: doc.photographerProfile?.business ?? "",
    },
    provider: doc.provider,
    packageName: doc.packageName,
    packagePrice: doc.packagePrice ?? 0,
    pages: doc.pages ?? 0,
    photosSelected: doc.photosSelected ?? 0,
    stage: doc.stage,
    stageHistory: (doc.stageHistory ?? []).map((entry: AnyDoc) => ({
      stage: entry.stage,
      at: new Date(entry.at).toISOString(),
      note: entry.note,
      by: entry.by,
    })),
    designer: designer ? { id: String(designer._id), name: designer.name } : null,
    printer: doc.printerId
      ? { id: doc.printerId, name: doc.printerName ?? doc.printerId }
      : null,
    trackingCode: doc.trackingCode ?? null,
    deliveryProof: doc.deliveryProof
      ? {
          id: String(doc.deliveryProof.id),
          url: doc.deliveryProof.url,
          kind: "delivery" as const,
          visibility: doc.deliveryProof.visibility ?? "private",
          alt: doc.deliveryProof.alt,
        }
      : null,
    proofs: (doc.proofs ?? []).map((p: AnyDoc) => ({
      id: String(p.id),
      url: p.url,
      kind: "proof" as const,
      visibility: p.visibility ?? "private",
      alt: p.alt,
    })),
    revisionNotes: (doc.revisionNotes ?? []).map((r: AnyDoc) => ({
      note: r.note,
      at: new Date(r.at).toISOString(),
      by: r.by,
      source: (r.source as "customer" | "admin") ?? "customer",
    })),
    designs: (doc.designs ?? []).map(designVersionDto),
    missingFlags: (doc.missingFlags ?? []).map((flag: AnyDoc) => ({
      note: flag.note,
      at: new Date(flag.at).toISOString(),
      by: flag.by,
    })),
    deliveryBrief: doc.deliveryBrief?.address
      ? {
          address: doc.deliveryBrief.address,
          landmark: doc.deliveryBrief.landmark,
          area: doc.deliveryBrief.area,
          window: doc.deliveryBrief.window,
          instructions: doc.deliveryBrief.instructions,
          phone: doc.deliveryBrief.phone,
        }
      : null,
    advancePaidAt: doc.advancePaidAt ? new Date(doc.advancePaidAt).toISOString() : null,
    customerNote: doc.bookingId?.note ?? null,
    receiverName: doc.receiverName ?? null,
    deliveryNote: doc.deliveryNote ?? null,
    failedAttempt: doc.failedAttempt?.reason
      ? {
          reason: doc.failedAttempt.reason,
          at: new Date(doc.failedAttempt.at).toISOString(),
          by: doc.failedAttempt.by,
        }
      : null,
    dueAt: doc.dueAt ? new Date(doc.dueAt).toISOString() : null,
    deliveredAt: doc.deliveredAt ? new Date(doc.deliveredAt).toISOString() : null,
    receiptConfirmedAt: doc.receiptConfirmedAt
      ? new Date(doc.receiptConfirmedAt).toISOString()
      : null,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}
