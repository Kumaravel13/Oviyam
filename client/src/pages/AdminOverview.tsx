import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { AdminOverviewDto } from "@oviyam/shared";
import { ArrowRight, CircleAlert } from "lucide-react";
import { get } from "../lib/api";
import { inr, percent } from "../lib/format";
import { EmptyState, Panel, Skeleton } from "../components/ui";
import { Kpi } from "../components/domain";

export function AdminOverview() {
  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => get<AdminOverviewDto>("/admin/overview"),
  });

  if (overview.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1100px] space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-52 w-full rounded-[14px]" />
      </div>
    );
  }

  if (!overview.data) {
    return (
      <EmptyState
        headingLevel="h1"
        title="Overview unavailable"
        body="Refresh the page or check that the API is running."
      />
    );
  }

  const data = overview.data;
  const needing = data.attention.filter((item) => item.count > 0);

  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight sm:text-[38px]">Operations overview</h1>
          <p className="mt-1.5 text-[13px] text-ink-2">
            Verification, bookings and album fulfilment across the Salem pilot.
          </p>
        </div>
        <p className="text-[11px] text-ink-3">Live from the marketplace database</p>
      </div>

      <Panel className="mt-6">
        <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
          <Kpi label="Verified studios" value={data.verifiedPhotographers} note={`${data.awaitingVerification} awaiting review`} />
          <Kpi label="Active bookings" value={data.activeBookings} note="Requested, accepted or scheduled" />
          <Kpi label="Album take-up" value={percent(data.albumTakeUp)} note="Of completed shoots" />
          <Kpi label="Average album" value={inr(data.averageAlbumValue)} note="Across all orders" />
          <Kpi label="Awaiting verification" value={data.awaitingVerification} note="Needs a decision" />
        </div>
      </Panel>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <Panel>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[20px]">Needs attention</h2>
            <span className="text-[11px] text-ink-3">{needing.reduce((sum, item) => sum + item.count, 0)} items</span>
          </div>
          {needing.length === 0 ? (
            <p className="mt-3 rounded-[10px] bg-leaf-soft px-3 py-2.5 text-[12px] text-leaf">
              Nothing waiting. The queue is clear.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {needing.map((item) => (
                <li key={item.key}>
                  <Link
                    to={item.href}
                    className="group flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="flex items-center gap-2 text-[12px] text-ink-2 transition-colors group-hover:text-ink">
                      <CircleAlert className="h-3.5 w-3.5 text-marigold-deep" aria-hidden />
                      {item.label}
                    </span>
                    <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                      {item.count}
                      <ArrowRight className="h-3 w-3 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <h2 className="font-display text-[20px]">Album economics</h2>
          <p className="mt-0.5 text-[12px] text-ink-2">Illustrative package pricing and partner cost.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="table-head">
                  <th className="pb-2">Package</th>
                  <th className="pb-2 text-right">Customer</th>
                  <th className="pb-2 text-right">Partner</th>
                  <th className="pb-2 text-right">Margin</th>
                </tr>
              </thead>
              <tbody>
                {data.economics.map((row) => (
                  <tr key={row.name}>
                    <td className="table-cell pl-0 font-medium text-ink">{row.name}</td>
                    <td className="table-cell text-right tabular-nums">{inr(row.price)}</td>
                    <td className="table-cell text-right tabular-nums text-ink-2">{inr(row.partnerCost)}</td>
                    <td className="table-cell text-right tabular-nums font-semibold text-leaf">{inr(row.margin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel className="mt-5">
        <h2 className="font-display text-[20px]">Where to work next</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "Review new studios", body: "Check portfolios, references and album capability before publishing.", to: "/admin/verification", label: "Verification queue" },
            { title: "Curate shoot locations", body: "Add places, refine their details, or publish a studio suggestion.", to: "/admin/locations", label: "Locations" },
            { title: "Run the album pipeline", body: "Assign designers and printers, then keep printing and delivery moving.", to: "/admin/orders", label: "Orders" },
            { title: "Check the trail", body: "Every publish, stage change and assignment is recorded with an actor.", to: "/admin/audit", label: "Audit log" },
          ].map((card) => (
            <Link
              key={card.title}
              to={card.to}
              className="rounded-[12px] border border-line bg-paper/50 p-4 transition-colors hover:border-ink-3 hover:bg-paper"
            >
              <p className="font-display text-[18px] leading-snug">{card.title}</p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-2">{card.body}</p>
              <p className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-marigold-deep">
                {card.label} <ArrowRight className="h-3 w-3" aria-hidden />
              </p>
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  );
}
