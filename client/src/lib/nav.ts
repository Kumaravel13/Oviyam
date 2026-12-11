import { CalendarDays, MapPin, Search, UserRound, type LucideIcon } from "lucide-react";
import type { MessageKey } from "./i18n";

export interface NavItem {
  labelKey: MessageKey;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

/**
 * The customer menu, shared by the public left rail and the workspace sidebar so the
 * two cannot drift apart.
 */
export const customerNav: NavItem[] = [
  { labelKey: "nav.photographers", to: "/", icon: Search, end: true },
  { labelKey: "nav.locations", to: "/locations", icon: MapPin },
  { labelKey: "nav.bookings", to: "/bookings", icon: CalendarDays },
  { labelKey: "nav.profile", to: "/profile", icon: UserRound },
];
