import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  PARTNER_ADDRESS_LABELS,
  PARTNER_KIND_LABELS,
  PARTNER_SERVICES,
  PARTNER_VEHICLES,
  type PartnerDetailDto,
} from "@oviyam/shared";
import { BadgeCheck, Clock3, Truck } from "lucide-react";
import { Link as RouterLink } from "react-router-dom";
import { get } from "../lib/api";
import { dateLabel } from "../lib/format";
import { useSession } from "../lib/session";
import { ButtonLink, Panel, Skeleton } from "../components/ui";

const labelsOf = (items: readonly { key: string; label: string }[], keys: string[]) =>
  keys.map((key) => items.find((item) => item.key === key)?.label ?? key).join(", ");

export function PartnerHub() {
  const { user } = useSession();
  const partner = useQuery({
    queryKey: ["partner", "me"],
    queryFn: () => get<PartnerDetailDto>("/partners/me"),
    retry: false,
    enabled: Boolean(user),
  });

  if (partner.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[900px] space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full rounded-[14px]" />
      </div>
    );
  }

  const data = partner.data;

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-[900px]">
        <h1 className="text-[32px] leading-tight sm:text-[38px]">Partner account</h1>
        <Panel className="mt-5">
          <h2 className="font-display text-[22px]">No partner application yet</h2>
          <p className="mt-2 max-w-[60ch] text-[13px] leading-relaxed text-ink-2">
            This account has no printer or delivery application. Apply with a business address,
            contact number and capacity. An administrator checks every detail before Oviyam places
            work with you.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <ButtonLink to="/join/partner">Start an application</ButtonLink>
            <ButtonLink to="/" variant="secondary">Back to discovery</ButtonLink>
          </div>
        </Panel>
      </div>
    );
  }

  const verified = data.status === "verified";
  const rejected = data.status === "rejected";

  return (
    <div className="mx-auto w-full max-w-[900px]">
      <p className="text-[12px] font-medium text-marigold-deep">
        {PARTNER_KIND_LABELS[data.kind]} · Partner account
      </p>
      <h1 className="mt-1 text-[32px] leading-tight sm:text-[38px]">{data.business}</h1>
      <p className="mt-1.5 text-[13px] text-ink-2">
        {data.city} · applied with {data.areas.join(", ")}
        {data.submittedAt ? ` · submitted ${dateLabel(data.submittedAt)}` : ""}
      </p>

      {verified && (
        <Panel className="mt-5 border-leaf/40 bg-leaf-soft">
          <div className="flex items-start gap-3">
            <BadgeCheck className="mt-0.5 h-5 w-5 text-leaf" aria-hidden />
            <div>
              <h2 className="font-display text-[22px] leading-tight">Verified partner</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
                An Oviyam administrator confirmed every detail
                {data.verifiedAt ? ` on ${dateLabel(data.verifiedAt)}` : ""}. Oviyam can now place
                {data.kind === "delivery" ? " deliveries" : " print work"} with you.
              </p>
              {data.kind === "delivery" ? (
                <div className="mt-4">
                  <ButtonLink to="/delivery">
                    <Truck className="h-3.5 w-3.5" /> Open the delivery queue
                  </ButtonLink>
                </div>
              ) : (
                <p className="mt-2 text-[12px] leading-relaxed text-ink-3">
                  An administrator will contact you when an approved album is ready for print.
                </p>
              )}
            </div>
          </div>
        </Panel>
      )}

      {data.status === "pending" && (
        <Panel className="mt-5">
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 h-5 w-5 text-marigold-deep" aria-hidden />
            <div>
              <h2 className="font-display text-[22px] leading-tight">Waiting for verification</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
                An administrator is checking your address, contact details and capacity. Verification
                usually takes one working day. You get a notification when it is done.
              </p>
            </div>
          </div>
        </Panel>
      )}

      {rejected && (
        <Panel className="mt-5 border-temple/30 bg-temple-soft">
          <h2 className="font-display text-[22px] leading-tight text-temple">Changes needed</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
            <span className="font-semibold">Admin note: </span>
            {data.reviewNote ?? "An administrator asked for changes before approval."}
          </p>
          <div className="mt-4">
            <ButtonLink to="/join/partner">Correct and resubmit</ButtonLink>
          </div>
        </Panel>
      )}

      <Panel className="mt-5">
        <h2 className="font-display text-[20px]">Your application</h2>
        <dl className="mt-4 grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
          {(
            [
              ["Partner type", PARTNER_KIND_LABELS[data.kind]],
              ["Years in business", `${data.experience} years`],
              [PARTNER_ADDRESS_LABELS[data.kind], data.address],
              ["Areas covered", data.areas.join(", ")],
              ["Phone", data.phone],
              ["Contact email", data.contactEmail || user?.email || "—"],
              [
                data.kind === "delivery" ? "How you deliver" : "Print services",
                data.kind === "delivery"
                  ? labelsOf(PARTNER_VEHICLES, data.vehicles)
                  : labelsOf(PARTNER_SERVICES, data.services),
              ],
              data.kind === "delivery"
                ? ["Per day", `${data.deliveriesPerDay ?? 0} deliveries`]
                : ["Turnaround", `${data.turnaroundDays ?? 0} days for one album`],
            ] as [string, string][]
          ).map(([label, value]) => (
            <div key={label} className="border-t border-line pt-2">
              <dt className="text-[11px] text-ink-3">{label}</dt>
              <dd className="mt-0.5 font-medium text-ink">{value || "—"}</dd>
            </div>
          ))}
        </dl>
        {data.notes && (
          <div className="mt-4 border-t border-line pt-3">
            <p className="text-[11px] text-ink-3">Notes for the admin</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{data.notes}</p>
          </div>
        )}
      </Panel>

      <Panel className="mt-5">
        <h2 className="font-display text-[20px]">About this account</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
          Change your name and phone on your{" "}
          <RouterLink to="/profile" className="link font-semibold">profile page</RouterLink>. To change
          the business address, services or capacity, send a new application and an administrator will
          check it again.
        </p>
      </Panel>

      <p className="mt-4 text-[12px] text-ink-2">
        <Link to="/" className="link">Back to discovery</Link>
      </p>
    </div>
  );
}
