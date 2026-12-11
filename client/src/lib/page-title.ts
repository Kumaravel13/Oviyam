import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Used for the landing page, whose title is the marketing line in `index.html`. */
export const BASE_TITLE = "Oviyam — Book the shoot. Treasure the album.";

const titles: Record<string, string> = {
  "/locations": "Shoot locations",
  "/login": "Sign in",
  "/register": "Create your account",
  "/join": "Join the Salem pilot",
  "/join/partner": "Partner application",
  "/partner": "Partner account",
  "/bookings": "My bookings",
  "/studio": "Studio workspace",
  "/admin": "Operations overview",
  "/admin/verification": "Verification",
  "/admin/locations": "Shoot locations",
  "/admin/orders": "Orders & bookings",
  "/admin/audit": "Audit log",
  "/designer": "Design queue",
  "/delivery": "My deliveries",
  "/profile": "Profile",
};

const patterns: Array<[RegExp, string]> = [
  [/^\/photographers\/[^/]+$/, "Photographer"],
  [/^\/book\/new\/[^/]+$/, "Request a booking"],
  [/^\/albums\/[^/]+$/, "Album order"],
];

/** The title for a route, or `null` when the shell should keep the base title. */
export function titleForPath(pathname: string): string | null {
  const exact = titles[pathname];
  if (exact) return exact;
  for (const [pattern, title] of patterns) {
    if (pattern.test(pathname)) return title;
  }
  return pathname === "/" ? null : "Page not found";
}

// Module-scoped so StrictMode's double effect (and a shell swap) never moves
// focus twice for the same URL.
let lastPath: string | null = null;

/**
 * Keeps `document.title` in step with the route and, on client-side navigation,
 * moves focus to the page's `h1` so keyboard and screen-reader users land on the
 * new content instead of the link they just followed. Initial page load keeps
 * the browser's own focus behaviour.
 */
export function useRouteTitleAndFocus(): void {
  const { pathname } = useLocation();

  useEffect(() => {
    const title = titleForPath(pathname);
    document.title = title ? `${title} · Oviyam` : BASE_TITLE;

    if (lastPath === pathname) return;
    const isInitialLoad = lastPath === null;
    lastPath = pathname;
    if (isInitialLoad) return;

    const main = document.getElementById("main-content");
    if (!main) return;
    const target = main.querySelector<HTMLElement>("h1") ?? main;
    target.tabIndex = -1;
    target.focus();
  }, [pathname]);
}
