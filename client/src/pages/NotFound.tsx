import { Link } from "react-router-dom";
import { useSession, homeFor } from "../lib/session";

export function NotFound() {
  const { user } = useSession();
  return (
    <div className="mx-auto flex w-full max-w-[620px] flex-col items-start px-5 py-20 sm:px-8">
      <p className="font-display text-[64px] leading-none text-marigold-deep">404</p>
      <h1 className="mt-3 text-[32px] leading-tight">This page is not part of the album</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
        The link may be old, or the page may belong to another workspace. Head back to a place that
        exists.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          to={user ? homeFor(user.role) : "/"}
          className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-deep"
        >
          {user ? "Open my workspace" : "Browse photographers"}
        </Link>
        <Link
          to="/locations"
          className="inline-flex h-10 items-center rounded-full border border-line-strong px-5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface"
        >
          Shoot locations
        </Link>
      </div>
    </div>
  );
}
