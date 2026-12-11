import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { PhotographerDetail } from "@oviyam/shared";
import { ArrowLeft, CalendarDays, MapPin, ShieldCheck, Star } from "lucide-react";
import { get } from "../lib/api";
import { dateLabel, inr } from "../lib/format";
import { cn } from "../lib/cn";
import { ButtonLink, EmptyState, Panel, Pill, Skeleton } from "../components/ui";
import { PhotoFrame } from "../components/domain";

type Detail = PhotographerDetail & { owner?: boolean; status?: string };

export function PhotographerProfile() {
  const { slug = "" } = useParams();
  const [selectedPackage, setSelectedPackage] = useState<string | null>(null);

  const profile = useQuery({
    queryKey: ["photographer", slug],
    queryFn: () => get<Detail>(`/photographers/${slug}`),
    retry: false,
  });

  if (profile.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1240px] px-5 py-10 sm:px-8">
        <Skeleton className="h-4 w-32" />
        <div className="mt-6 grid gap-8 md:grid-cols-[1.4fr_0.6fr]">
          <Skeleton className="aspect-[16/10] w-full rounded-[14px]" />
          <div className="space-y-3">
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-28 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (profile.isError || !profile.data) {
    return (
      <div className="mx-auto w-full max-w-[1240px] px-5 py-16 sm:px-8">
        <EmptyState
          headingLevel="h1"
          title="This studio is not available"
          body="The profile may be awaiting verification, or the link may have changed. Browse other verified studios in Salem."
          action={<ButtonLink to="/">Browse studios</ButtonLink>}
        />
      </div>
    );
  }

  const studio = profile.data;
  const chosen =
    studio.packages.find((pkg) => pkg.id === selectedPackage) ?? studio.packages[0] ?? null;
  const hero = studio.portfolio[0]?.url;
  const rest = studio.portfolio.slice(1);

  return (
    <div className="mx-auto w-full max-w-[1240px] px-5 py-8 sm:px-8 sm:py-10">
      <Link to="/" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-2 hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> All studios
      </Link>

      {studio.owner && studio.status !== "verified" && (
        <div className="mt-4 rounded-[10px] border border-marigold/40 bg-marigold-soft px-4 py-2.5 text-[12px] text-ink-2">
          This is your preview. The public profile appears after Oviyam verification.
        </div>
      )}

      <div className="mt-4 grid gap-8 md:grid-cols-[1.5fr_0.8fr] md:gap-10">
        <div className="min-w-0 max-md:contents">
          <div className="order-1 overflow-hidden rounded-[14px]">
            <PhotoFrame
              src={hero}
              alt={`${studio.business} cover photograph`}
              ratio="16/10"
              label={studio.business}
              className="rounded-[14px]"
            />
          </div>

          <div className="order-2 mt-6 flex flex-wrap items-start gap-3 max-md:mt-0">
            <div>
              <h1 className="text-[34px] leading-tight sm:text-[42px]">{studio.business}</h1>
              <p className="mt-1 text-[14px] text-ink-2">
                {studio.name} · {studio.experience} of practice
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-2">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-ink-3" aria-hidden />
                  {studio.areas.join(" · ")}
                </span>
                {studio.reviewsCount > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-marigold text-marigold" aria-hidden />
                    {studio.rating.toFixed(1)} from {studio.reviewsCount} reviews
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-leaf">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                  Verified by Oviyam
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {studio.categories.map((category) => (
                <Pill key={category}>{category}</Pill>
              ))}
            </div>
          </div>

          <div className="order-4 mt-7 border-t border-line pt-6 max-md:mt-0">
            <h2 className="font-display text-[22px]">About the studio</h2>
            <p className="mt-2 max-w-[68ch] text-[14px] leading-[1.8] text-ink-2">{studio.bio}</p>
            <dl className="mt-5 grid gap-4 text-[12px] sm:grid-cols-3">
              <div>
                <dt className="text-ink-3">Service areas</dt>
                <dd className="mt-0.5 font-medium text-ink">{studio.areas.join(", ")}</dd>
              </div>
              <div>
                <dt className="text-ink-3">Next available</dt>
                <dd className="mt-0.5 font-medium text-ink">{studio.nextAvailable ?? "Ask the studio"}</dd>
              </div>
              <div>
                <dt className="text-ink-3">Album services</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {studio.album.enabled
                    ? [
                        studio.album.canDesign && "designs albums",
                        studio.album.canPrint && "arranges printing",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Offered"
                    : "Not offered"}
                </dd>
              </div>
            </dl>
          </div>

          {rest.length > 0 && (
            <div className="order-5 mt-7 border-t border-line pt-6 max-md:mt-0">
              <h2 className="font-display text-[22px]">Recent work</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {rest.map((item, index) => (
                  <PhotoFrame
                    key={item.id}
                    src={item.url}
                    alt={item.alt ?? `${studio.business} portfolio photograph ${index + 2}`}
                    ratio="3/2"
                    label={studio.business}
                  />
                ))}
              </div>
            </div>
          )}

          {studio.reviews.length > 0 && (
            <div className="order-6 mt-7 border-t border-line pt-6 max-md:mt-0">
              <h2 className="font-display text-[22px]">What customers say</h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {studio.reviews.map((review) => (
                  <li key={`${review.name}-${review.date}`} className="rounded-[12px] border border-line bg-surface p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-ink">{review.name}</p>
                      <span className="flex items-center gap-0.5 text-[11px] text-ink-2">
                        <Star className="h-3 w-3 fill-marigold text-marigold" aria-hidden />
                        {review.rating}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-ink-2">“{review.text}”</p>
                    <p className="mt-2 text-[10px] text-ink-3">{review.date}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside className="order-3 md:sticky md:top-[92px] md:self-start">
          <Panel>
            <p className="text-[11px] text-ink-3">Starting price</p>
            <p className="mt-1 font-display text-[32px] text-ink">{inr(studio.startingPrice)}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-ink-2">
              <CalendarDays className="h-3.5 w-3.5 text-ink-3" aria-hidden />
              Next available {studio.nextAvailable ?? "on request"}
            </p>

            <div className="mt-5 border-t border-line pt-4">
              <p className="text-[12px] font-semibold text-ink">Choose a package</p>
              <div className="mt-2.5 space-y-2" role="radiogroup" aria-label="Package">
                {studio.packages.length === 0 && (
                  <p className="text-[12px] text-ink-2">The studio will quote after your request.</p>
                )}
                {studio.packages.map((pkg) => {
                  const active = chosen?.id === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedPackage(pkg.id)}
                      className={cn(
                        "w-full rounded-[10px] border px-3 py-2.5 text-left transition-colors",
                        active
                          ? "border-ink bg-paper"
                          : "border-line hover:border-line-strong hover:bg-paper/60",
                      )}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-semibold text-ink">{pkg.name}</span>
                        <span className="text-[13px] font-semibold text-ink">{inr(pkg.price)}</span>
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-2">{pkg.note}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <ButtonLink
              to={`/book/new/${studio.slug}?package=${chosen?.id ?? ""}`}
              size="lg"
              block
              className="mt-5"
            >
              Request booking
            </ButtonLink>
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-ink-3">
              No payment now. Oviyam charges the studio a commission on confirmed jobs.
            </p>

            <div className="mt-5 rounded-[10px] bg-paper p-3">
              <p className="text-[11px] font-semibold text-ink">Album after the shoot</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-2">
                {studio.album.enabled
                  ? studio.album.canDesign || studio.album.canPrint
                    ? "This studio can make your album, or you can choose Oviyam's design and print team."
                    : "Album services are listed but not yet available."
                  : "You can still choose Oviyam's managed album service after the shoot."}
              </p>
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
