import { Link, Outlet, useLocation, useSearchParams } from "react-router-dom";
import {
  BadgeCheck,
  ClipboardList,
  FolderUp,
  Images,
  LayoutDashboard,
  MapPin,
  MessagesSquare,
  Package,
  Palette,
  ShieldCheck,
  Truck,
  UserRound,
  Wallet,
} from "lucide-react";
import type { Role } from "@oviyam/shared";
import { cn } from "../lib/cn";
import { useRouteTitleAndFocus } from "../lib/page-title";
import { customerNav, type NavItem as BaseNavItem } from "../lib/nav";
import { useSession } from "../lib/session";
import { localizedRole, useI18n } from "../lib/i18n";
import { LanguageSwitcher } from "../components/ui";
import { NotificationBell } from "../components/domain";
import { AvatarMenu } from "./AvatarMenu";

interface NavItem extends BaseNavItem {
  section?: string;
}

const navigation: Record<Role, NavItem[]> = {
  customer: customerNav,
  photographer: [
    { labelKey: "ws.overview", to: "/studio", icon: LayoutDashboard, section: "overview" },
    { labelKey: "ws.requests", to: "/studio?section=requests", icon: ClipboardList },
    { labelKey: "ws.handover", to: "/studio?section=handover", icon: FolderUp },
    { labelKey: "ws.albums", to: "/studio?section=albums", icon: Images },
    { labelKey: "nav.portfolio", to: "/studio?section=profile", icon: Palette },
    { labelKey: "ws.packages", to: "/studio?section=packages", icon: Package },
    { labelKey: "ws.earnings", to: "/studio?section=earnings", icon: Wallet },
    { labelKey: "ws.messages", to: "/studio?section=desk", icon: MessagesSquare },
  ],
  admin: [
    { labelKey: "ws.overview", to: "/admin", icon: LayoutDashboard, end: true },
    { labelKey: "ws.verification", to: "/admin/verification", icon: ShieldCheck },
    { labelKey: "nav.locations", to: "/admin/locations", icon: MapPin },
    { labelKey: "ws.orders", to: "/admin/orders", icon: ClipboardList },
    { labelKey: "ws.handover", to: "/admin/handover", icon: FolderUp },
    { labelKey: "ws.messages", to: "/admin/messages", icon: MessagesSquare },
    { labelKey: "ws.audit", to: "/admin/audit", icon: Images },
  ],
  designer: [
    { labelKey: "ws.designQueue", to: "/designer", icon: Palette, end: true },
    { labelKey: "nav.profile", to: "/profile", icon: UserRound },
  ],
  delivery: [
    { labelKey: "ws.deliveries", to: "/delivery", icon: Truck, end: true },
    { labelKey: "nav.partner", to: "/partner", icon: BadgeCheck },
    { labelKey: "nav.profile", to: "/profile", icon: UserRound },
  ],
  printer: [
    { labelKey: "nav.partner", to: "/partner", icon: BadgeCheck, end: true },
    { labelKey: "nav.profile", to: "/profile", icon: UserRound },
  ],
};

export function WorkspaceShell() {
  const { user } = useSession();
  const { language, t } = useI18n();
  const location = useLocation();
  const [params] = useSearchParams();
  useRouteTitleAndFocus();
  if (!user) return null;

  const items = navigation[user.role];
  const studioSection = params.get("section") ?? "overview";

  function isActive(item: NavItem) {
    if (location.pathname !== item.to.split("?")[0]) return false;
    if (location.pathname === "/studio") return (item.section ?? "overview") === studioSection;
    return true;
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/94 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-5 sm:px-7">
          <div className="flex min-w-0 items-baseline gap-3">
            <Link
              to={user.role === "customer" ? "/" : navigation[user.role][0].to}
              className="font-display text-[23px] font-semibold tracking-[-0.02em] text-ink"
            >
              Oviyam
            </Link>
            <span className="hidden text-[11px] text-ink-3 md:block">
              {localizedRole(user.role, language)} {t("role.workspace")} · {t("place.salem")}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <NotificationBell />
            <AvatarMenu />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col lg:flex-row">
        <aside className="border-b border-line lg:w-[236px] lg:shrink-0 lg:border-b-0 lg:border-r">
          <div className="flex flex-wrap gap-1 px-4 py-3 lg:sticky lg:top-16 lg:flex-col lg:gap-1 lg:px-4 lg:py-7">
            {items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-surface text-ink shadow-quiet"
                      : "text-ink-2 hover:bg-paper-deep/60 hover:text-ink",
                  )}
                >
                  <Icon className={cn("h-4 w-4", active ? "text-marigold-deep" : "text-ink-3")} aria-hidden />
                  {t(item.labelKey)}
                </Link>
              );
            })}
            <div className="mt-auto hidden border-t border-line pt-4 lg:block">
              <p className="px-3 text-[11px] leading-relaxed text-ink-3">
                {user.name}
                <br />
                {user.email}
              </p>
            </div>
          </div>
        </aside>

        <main id="main-content" className="min-w-0 flex-1 px-5 py-7 sm:px-7 lg:px-9 lg:py-9">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      <footer className="border-t border-line bg-paper-deep/50">
        <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-2 px-5 py-4 text-[11px] text-ink-3 sm:px-7">
          <span>{t("footer.product")}</span>
          <span>
            {localizedRole(user.role, language)} {t("role.workspace")} · {t("footer.pilot")}
          </span>
        </div>
      </footer>
    </div>
  );
}
