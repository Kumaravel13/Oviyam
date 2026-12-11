import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BUDGET_BANDS,
  CATEGORIES,
  CITIES,
  type PhotographerSummary,
} from "@oviyam/shared";
import { ArrowRight, MapPin, Search, SearchX } from "lucide-react";
import { apiWithMeta, get } from "../lib/api";
import { inr } from "../lib/format";
import { cn } from "../lib/cn";
import { ButtonLink, EmptyState, Input, Select, Skeleton } from "../components/ui";
import { PhotoFrame, PhotographerCard } from "../components/domain";
import { useI18n } from "../lib/i18n";

interface PackageInfo {
  id: string;
  key: string;
  name: string;
  pages: number;
  photos: string;
  size: string;
  price: number;
  blurb: string;
}

export function Landing() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get("q") ?? "");

  const category = params.get("category") ?? "";
  const budget = params.get("budget") ?? "any";
  const city = params.get("city") ?? "";
  const sort = params.get("sort") ?? "recommended";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (searchText) next.set("q", searchText);
          else next.delete("q");
          return next;
        },
        { replace: true },
      );
    }, 320);
    return () => window.clearTimeout(timer);
  }, [searchText, setParams]);

  const query = new URLSearchParams();
  if (category) query.set("category", category);
  if (budget && budget !== "any") query.set("budget", budget);
  if (city) query.set("city", city);
  if (searchText) query.set("q", searchText);
  if (sort) query.set("sort", sort);
  query.set("limit", "12");

  const studios = useQuery({
    queryKey: ["photographers", query.toString()],
    queryFn: () =>
      apiWithMeta<PhotographerSummary[]>(`/photographers?${query.toString()}`),
  });

  const packages = useQuery({
    queryKey: ["packages"],
    queryFn: () => get<PackageInfo[]>("/meta/packages"),
  });

  function setFilter(key: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (!value || (key === "budget" && value === "any")) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );
  }

  const items = studios.data?.data ?? [];
  const total = Number(studios.data?.meta?.total ?? items.length);
  const hasFilters = Boolean(category || budget !== "any" || city || searchText);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="relative mx-auto grid w-full max-w-[1240px] items-center gap-10 px-5 pb-12 pt-12 sm:px-8 md:grid-cols-[1.05fr_0.95fr] md:pb-16 md:pt-16">
          <div className="animate-rise">
            <div className="flex items-center gap-2 text-[12px] text-ink-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/70 px-2.5 py-1">
                <MapPin className="h-3 w-3" aria-hidden /> {t("landing.pilot")}
              </span>
            </div>
            <h1 className="display mt-5 text-[clamp(2.375rem,8.5vw,4.375rem)] leading-[0.98]">
              {t("landing.title1")}
              <br />
              {t("landing.title2")}
              <br />
              <span className="text-marigold-deep">{t("landing.title3")}</span>
            </h1>
            <p className="lede mt-6 max-w-[46ch]">{t("landing.lede")}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#studios"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary transition-colors hover:bg-primary-deep"
              >
                {t("landing.browse")}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              <ButtonLink to="/locations" variant="secondary" size="lg">
                {t("landing.explore")}
              </ButtonLink>
            </div>
            <dl className="mt-9 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-5 text-[12px]">
              <div>
                <dt className="text-ink-3">{t("landing.verified")}</dt>
                <dd className="mt-0.5 font-display text-xl text-ink">12</dd>
              </div>
              <div>
                <dt className="text-ink-3">{t("landing.packages")}</dt>
                <dd className="mt-0.5 font-display text-xl text-ink">3</dd>
              </div>
              <div>
                <dt className="text-ink-3">{t("landing.scouted")}</dt>
                <dd className="mt-0.5 font-display text-xl text-ink">9</dd>
              </div>
            </dl>
          </div>

          <div className="relative hidden h-[430px] md:block" aria-hidden>
            <div className="absolute right-0 top-0 w-[58%]">
              <PhotoFrame
                src="/demo/photo-01.svg"
                alt=""
                ratio="4/5"
                label="Wedding"
                className="shadow-lift"
              />
            </div>
            <div className="absolute bottom-0 left-0 w-[40%]">
              <PhotoFrame
                src="/demo/photo-07.svg"
                alt=""
                ratio="3/4"
                label="Pre-wedding"
                className="shadow-lift"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Studios */}
      <section id="studios" className="mx-auto w-full max-w-[1240px] scroll-mt-24 px-5 py-12 sm:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-[30px] leading-tight sm:text-[36px]">{t("landing.findTitle")}</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-2">{t("landing.findBody")}</p>
          </div>
          <p className="text-[12px] text-ink-3">
            {studios.isLoading
              ? t("landing.loading")
              : `${total} ${total === 1 ? t("landing.studio") : t("landing.studios")}`}
          </p>
        </div>

        <div className="mt-7 space-y-4">
          <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <label className="relative block">
              <span className="sr-only">Search studios</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden />
              <Input
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Studio, style or area"
                className="h-11 pl-10"
              />
            </label>
            <Select value={city} onChange={(event) => setFilter("city", event.target.value)} aria-label="City">
              <option value="">All cities</option>
              {CITIES.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </Select>
            <Select value={budget} onChange={(event) => setFilter("budget", event.target.value)} aria-label="Budget">
              {BUDGET_BANDS.map((band) => (
                <option key={band.key} value={band.key}>{band.label}</option>
              ))}
            </Select>
            <Select value={sort} onChange={(event) => setFilter("sort", event.target.value)} aria-label="Sort">
              <option value="recommended">Recommended</option>
              <option value="rating">Highest rated</option>
              <option value="price_low">Price: low first</option>
              <option value="price_high">Price: high first</option>
            </Select>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Photography category">
            <button
              type="button"
              onClick={() => setFilter("category", "")}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors",
                !category
                  ? "border-primary bg-primary text-on-primary"
                  : "border-line bg-surface text-ink-2 hover:border-ink-3",
              )}
            >
              All work
            </button>
            {CATEGORIES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setFilter("category", category === option ? "" : option)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors",
                  category === option
                    ? "border-primary bg-primary text-on-primary"
                    : "border-line bg-surface text-ink-2 hover:border-ink-3",
                )}
              >
                {option}
              </button>
            ))}
            {hasFilters && (
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-[12px] font-medium text-marigold-deep hover:underline"
                onClick={() => {
                  setSearchText("");
                  setParams(new URLSearchParams(), { replace: true });
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        <div className="stagger mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {studios.isLoading
            ? Array.from({ length: 6 }).map((_, index) => (
                <div key={index}>
                  <Skeleton className="aspect-[4/5] w-full rounded-[10px]" />
                  <Skeleton className="mt-3 h-5 w-2/3" />
                  <Skeleton className="mt-2 h-3 w-1/2" />
                </div>
              ))
            : items.map((photographer) => (
                <PhotographerCard key={photographer.id} photographer={photographer} />
              ))}
        </div>

        {!studios.isLoading && items.length === 0 && (
          <div className="mt-8">
            <EmptyState
              icon={<SearchX className="h-5 w-5" />}
              title="No studios match those filters"
              body="Try a wider budget, a nearby city, or a different category. New studios join every month."
              action={
                <button
                  className="text-[13px] font-semibold text-marigold-deep hover:underline"
                  onClick={() => {
                    setSearchText("");
                    setParams(new URLSearchParams(), { replace: true });
                  }}
                >
                  Clear filters
                </button>
              }
            />
          </div>
        )}
      </section>

      {/* Album */}
      <section className="border-y border-line bg-surface/60">
        <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-5 py-14 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:py-16">
          <div>
            <h2 className="text-[32px] leading-tight sm:text-[40px]">
              The album, handled
              <span className="block text-marigold-deep">after the last photograph.</span>
            </h2>
            <p className="lede mt-4 max-w-[44ch]">
              Choose Oviyam&apos;s design and print team, or let your studio make it. Either way you
              approve the proof before anything goes to print, and confirm receipt when it reaches
              you.
            </p>
            <ul className="mt-6 space-y-2.5 text-[13px] text-ink-2">
              {[
                "A designer is assigned to your photographs",
                "You review the proof and request changes",
                "Printing starts only after your approval",
                "Delivery is tracked, receipt is confirmed by you",
              ].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-marigold" aria-hidden />
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(packages.data ?? []).map((pkg) => (
              <div key={pkg.id} className="flex flex-col rounded-[14px] border border-line bg-paper/70 p-4">
                <p className="font-display text-xl text-ink">{pkg.name}</p>
                <p className="mt-1 text-[11px] text-ink-3">{pkg.size} · {pkg.pages} pages</p>
                <p className="mt-4 font-display text-[24px] text-ink">{inr(pkg.price)}</p>
                <p className="mt-2 text-[12px] leading-relaxed text-ink-2">{pkg.blurb}</p>
                <p className="mt-auto pt-4 text-[11px] text-ink-3">{pkg.photos}</p>
              </div>
            ))}
            {!packages.data && (
              <div className="sm:col-span-3">
                <Skeleton className="h-40 w-full rounded-[14px]" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto w-full max-w-[1240px] px-5 py-14 sm:px-8 md:py-16">
        <h2 className="text-[30px] sm:text-[34px]">How it works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {[
            {
              title: "Choose the work, not a directory",
              body: "Compare portfolios, starting prices and reviews. Send a request with your date, package and notes — no payment yet.",
            },
            {
              title: "Keep the shoot in view",
              body: "The studio accepts, confirms the schedule and marks the shoot complete. Every step is visible in My bookings.",
            },
            {
              title: "Approve the album, then receive it",
              body: "Pick who makes the album after the shoot. Review the proof, request changes, and confirm receipt when it arrives.",
            },
          ].map((step, index) => (
            <li key={step.title} className="border-t border-ink/25 pt-4">
              <span className="text-[11px] font-semibold text-marigold-deep">0{index + 1}</span>
              <h3 className="mt-2 font-display text-[20px] leading-snug">{step.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-line bg-surface px-6 py-6">
          <div>
            <p className="font-display text-[22px]">Photographer in Salem?</p>
            <p className="mt-1 text-[13px] text-ink-2">
              Apply once. After verification your studio appears in discovery with packages and availability.
            </p>
          </div>
          <Link
            to="/join"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-deep"
          >
            Apply to join
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  );
}
