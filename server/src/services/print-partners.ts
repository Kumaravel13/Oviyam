import { Types } from "mongoose";
import { PRINT_PARTNERS } from "@oviyam/shared";
import { Partner } from "../models/Partner";

export interface PrintPartnerInfo {
  id: string;
  name: string;
  city?: string;
  address?: string;
  phone?: string;
}

/**
 * An album stores either a demo print partner id (`pr1`) or a registered printer's
 * account id. Both resolve to one pick-up point for the delivery partner.
 */
export async function resolvePrintPartner(printerId?: string | null): Promise<PrintPartnerInfo | null> {
  if (!printerId) return null;

  const seeded = PRINT_PARTNERS.find((partner) => partner.id === printerId);
  if (seeded) return { id: seeded.id, name: seeded.name, city: seeded.city };

  if (Types.ObjectId.isValid(printerId)) {
    const partner = await Partner.findById(printerId);
    if (partner) {
      return {
        id: String(partner._id),
        name: partner.business,
        city: partner.city,
        address: partner.address,
        phone: partner.phone,
      };
    }
  }
  return null;
}
