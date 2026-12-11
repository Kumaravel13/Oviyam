import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { MapPin } from "lucide-react";
import { useSession, homeFor } from "../lib/session";
import { cn } from "../lib/cn";
import { customerNav } from "../lib/nav";
import { ButtonLink, LanguageSwitcher } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useRouteTitleAndFocus } from "../lib/page-title";
import { AvatarMenu } from "./AvatarMenu";

const links = [
  { to: "/", labelKey: "nav.photographers", end: true },
  { to: "/locations", labelKey: "nav.locations", end: false },
] as const;

export function PublicShell() {
  const { user, loading } = useSession();
  const { t } = useI18n();
  const location = useLocation();
  useRouteTitleAndFocus();
  const isCustomer = user?.role === "customer";

  // Staff and guests keep the header menu; customers get the rail (and its compact
  // equivalent on narrow screens) instead.
  const menuLinks = [
    ...links,
    ...(user && user.role !== "customer"
      ? [{ to: homeFor(user.role), labelKey: "nav.workspace" as const, end: false }]
      : []),
  ];

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" className="flex items-center" aria-label="Oviyam home">
            <span className="font-display text-[25px] font-semibold tracking-[-0.02em] text-ink">Oviyam</span>
          </Link>

          <nav
            className={cn("hidden items-center gap-1", !isCustomer && "sm:flex")}
            aria-label={t("nav.primary")}
          >
            {menuLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    "nav-link rounded-full px-3 py-2 text-[13px] font-medium transition-colors",
                    isActive ? "is-active text-ink" : "text-ink-2 hover:text-ink",
                  )
                }
              >
                {t(link.labelKey)}
              </NavLink>
            ))}
            <span className="ml-3 flex items-center gap-1 text-[11px] text-ink-3">
              <MapPin className="h-3 w-3" aria-hidden />
              {t("place.salem")}
            </span>
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            {loading ? null : user ? (
              <>
                {user.role !== "customer" && (
                  <ButtonLink
                    to={homeFor(user.role)}
                    variant="secondary"
                    size="sm"
                    className="hidden sm:inline-flex"
                  >
                    {t("nav.openWorkspace")}
                  </ButtonLink>
                )}
                <AvatarMenu />
              </>
            ) : (
              <>
                <ButtonLink to="/join" variant="ghost" size="sm" className="hidden md:inline-flex">
                  {t("nav.workWithUs")}
                </ButtonLink>
                <ButtonLink
                  to="/login"
                  variant={location.pathname === "/login" ? "secondary" : "primary"}
                  size="sm"
                >
                  {t("nav.signIn")}
                </ButtonLink>
              </>
            )}
          </div>
        </div>

        <div className={cn("border-t border-line", isCustomer ? "lg:hidden" : "sm:hidden")}>
          <nav
            className="mx-auto flex w-full max-w-[1240px] flex-wrap gap-1 px-4 py-2"
            aria-label={t("nav.compact")}
          >
            {(isCustomer ? customerNav : menuLinks).map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center rounded-[10px] px-3 py-2 text-[13px] font-medium transition-colors",
                    isActive
                      ? "bg-surface text-ink shadow-quiet"
                      : "text-ink-2 hover:bg-paper-deep/60 hover:text-ink",
                  )
                }
              >
                {t(link.labelKey)}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {isCustomer ? (
        <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col lg:flex-row">
          <aside className="hidden border-line lg:block lg:w-[236px] lg:shrink-0 lg:border-r">
            <div className="flex flex-col gap-1 lg:sticky lg:top-16 lg:px-4 lg:py-7">
              {customerNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-medium transition-colors",
                        isActive
                          ? "bg-surface text-ink shadow-quiet"
                          : "text-ink-2 hover:bg-paper-deep/60 hover:text-ink",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn("h-4 w-4", isActive ? "text-marigold-deep" : "text-ink-3")}
                          aria-hidden
                        />
                        {t(item.labelKey)}
                      </>
                    )}
                  </NavLink>
                );
              })}
              <div className="mt-auto border-t border-line pt-4">
                <p className="px-3 text-[11px] leading-relaxed text-ink-3">
                  {user.name}
                  <br />
                  {user.email}
                </p>
              </div>
            </div>
          </aside>

          <main id="main-content" className="min-w-0 flex-1">
            <div key={location.pathname} className="page-enter">
              <Outlet />
            </div>
          </main>
        </div>
      ) : (
        <main id="main-content" className="flex-1">
          <div key={location.pathname} className="water-page">
            <Outlet />
          </div>
        </main>
      )}

      <footer className="mt-16 border-t border-line bg-paper-deep/50">
        <div className="mx-auto grid w-full max-w-[1240px] gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-display text-xl text-ink">Oviyam</p>
            <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-ink-2">{t("footer.tagline")}</p>
          </div>
          <div>
            <p className="text-[12px] font-semibold text-ink">{t("footer.customers")}</p>
            <ul className="mt-2 space-y-1.5 text-[13px] text-ink-2">
              <li><Link className="link" to="/">{t("footer.find")}</Link></li>
              <li><Link className="link" to="/locations">{t("nav.locations")}</Link></li>
              <li><Link className="link" to="/bookings">{t("nav.bookings")}</Link></li>
              <li><Link className="link" to="/profile">{t("nav.profile")}</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-[12px] font-semibold text-ink">{t("footer.studios")}</p>
            <ul className="mt-2 space-y-1.5 text-[13px] text-ink-2">
              <li><Link className="link" to="/join">{t("footer.apply")}</Link></li>
              <li><Link className="link" to="/join/partner">{t("footer.partners")}</Link></li>
              <li><Link className="link" to="/login">{t("footer.studioSignIn")}</Link></li>
            </ul>
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-[1240px] flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-4 text-[11px] text-ink-3 sm:px-8">
          <span>{t("footer.product")}</span>
          <span>{t("footer.pilot")}</span>
        </div>
      </footer>
    </div>
  );
}


export function WorkspaceOutlet() {
  return <Outlet />;
}
