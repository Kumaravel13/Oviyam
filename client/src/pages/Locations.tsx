import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { LocationDto } from "@oviyam/shared";
import { MapPin } from "lucide-react";
import { get } from "../lib/api";
import { cn } from "../lib/cn";
import { ButtonLink, EmptyState, Skeleton } from "../components/ui";
import { PhotoFrame } from "../components/domain";

export function Locations() {
  const [category, setCategory] = useState("");
  const locations = useQuery({
    queryKey: ["locations"],
    queryFn: () => get<LocationDto[]>("/meta/locations"),
  });

  const categories = useMemo(
    () => Array.from(new Set((locations.data ?? []).map((location) => location.category))),
    [locations.data],
  );

  const items = (locations.data ?? []).filter(
    (location) => !category || location.category === category,
  );

  return (
    <div className="mx-auto w-full max-w-[1240px] px-5 py-10 sm:px-8 sm:py-14">
      <div className="max-w-2xl">
        <p className="text-[12px] font-medium text-marigold-deep">Salem & surrounding outdoor locations</p>
        <h1 className="mt-1 text-[clamp(2.125rem,6vw,3rem)] leading-[1.04]">Shoot locations</h1>
        <p className="lede mt-3">
          Nine places we have checked for light, access and permissions. Share the one you like in your
          booking notes — the studio will confirm timings.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCategory("")}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors",
            !category ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-ink-2 hover:border-ink-3",
          )}
        >
          All places
        </button>
        {categories.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setCategory(option === category ? "" : option)}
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
      </div>

      {locations.isLoading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-64 rounded-[14px]" />
          ))}
        </div>
      ) : (
        <div className="stagger mt-8 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((location) => (
            <article key={location.id} className="surface lift flex h-full flex-col overflow-hidden">
              <div className="relative">
                <PhotoFrame
                  src={location.imageUrl}
                  alt={location.name}
                  ratio="3/2"
                  label={location.name}
                  className="rounded-none"
                />
                {location.tag ? (
                  <span className="absolute left-3 top-3 rounded-full bg-surface/90 px-2.5 py-1 text-[10px] font-medium text-ink-2 shadow-sm backdrop-blur-sm">
                    {location.tag}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-1 flex-col border-t border-line p-4">
                <h2 className="font-display text-[20px] leading-snug">{location.name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-3">
                  <MapPin className="h-3 w-3" aria-hidden />
                  {location.category} · {location.distanceKm} km from Salem centre
                </p>
                <p className="mt-2.5 text-[12px] font-medium leading-relaxed text-ink">{location.description}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-3">{location.accessNote}</p>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                  {location.shootTypes.map((type) => (
                    <span key={type} className="rounded-full bg-paper-deep px-2.5 py-1 text-[10px] font-medium text-ink-2">
                      {type}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {!locations.isLoading && items.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title="No places in this category"
            body="Clear the filter to see all nine scouted locations around Salem."
            action={<ButtonLink to="/" variant="secondary">Back to photographers</ButtonLink>}
          />
        </div>
      )}

      <p className="mt-10 text-[11px] text-ink-3">
        Place photographs from Wikimedia Commons —{" "}
        <a href="/locations/CREDITS.md" className="underline hover:text-ink">
          photo credits and licences
        </a>
        .
      </p>
    </div>
  );
}
