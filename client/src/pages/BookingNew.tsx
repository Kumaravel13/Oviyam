import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ALBUM_PREFERENCE_LABELS, OCCASIONS, type BookingDto, type PhotographerDetail } from "@oviyam/shared";
import { ArrowLeft, CalendarDays, Check, MapPin } from "lucide-react";
import { get, post } from "../lib/api";
import { dateLabel, inr } from "../lib/format";
import { cn } from "../lib/cn";
import { Button, ButtonLink, Field, Input, Panel, Select, Skeleton, Textarea } from "../components/ui";
import { BookingSteps, PhotoFrame } from "../components/domain";

const today = new Date().toISOString().slice(0, 10);

export function BookingNew() {
  const { photographerId: slug = "" } = useParams();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    occasion: "Wedding",
    eventDate: today,
    packageId: params.get("package") ?? "",
    note: "",
    albumPreference: "discuss" as "discuss" | "oviyam" | "photographer",
  });
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<BookingDto | null>(null);

  const studio = useQuery({
    queryKey: ["photographer", slug],
    queryFn: () => get<PhotographerDetail>(`/photographers/${slug}`),
    retry: false,
  });

  const selected = useMemo(() => {
    const packages = studio.data?.packages ?? [];
    return packages.find((pkg) => pkg.id === form.packageId) ?? packages[0] ?? null;
  }, [studio.data, form.packageId]);

  const submit = useMutation({
    mutationFn: () =>
      post<BookingDto>("/bookings", {
        photographerId: studio.data?.id,
        occasion: form.occasion,
        eventDate: form.eventDate,
        packageId: selected?.id,
        note: form.note || undefined,
        albumPreference: form.albumPreference,
      }),
    onSuccess: (booking) => setCreated(booking),
    onError: (submitError: unknown) =>
      setError(submitError instanceof Error ? submitError.message : "Could not send the request"),
  });

  if (studio.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[980px] grid gap-6 md:grid-cols-[1.3fr_0.7fr]">
        <Skeleton className="h-96 rounded-[14px]" />
        <Skeleton className="h-64 rounded-[14px]" />
      </div>
    );
  }

  if (studio.isError || !studio.data) {
    return (
      <div className="mx-auto w-full max-w-[620px] py-16">
        <Panel>
          <h1 className="text-[26px]">This studio is unavailable</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
            The profile may be awaiting verification. Browse other verified studios in Salem.
          </p>
          <div className="mt-5"><ButtonLink to="/">Browse studios</ButtonLink></div>
        </Panel>
      </div>
    );
  }

  const detail = studio.data;

  if (created) {
    return (
      <div className="mx-auto w-full max-w-[640px] py-8">
        <p className="flex items-center gap-2 text-[12px] font-semibold text-leaf">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-leaf text-paper">
            <Check className="h-3 w-3" />
          </span>
          Request sent
        </p>
        <h1 className="mt-2 text-[34px] leading-tight">Your request is with the studio</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
          {detail.business} will accept or decline <strong className="font-semibold">{created.code}</strong>.
          Follow every step in My bookings.
        </p>
        <Panel className="mt-5">
          <BookingSteps status={created.status} />
          <dl className="mt-5 grid gap-3 border-t border-line pt-4 text-[13px] sm:grid-cols-2">
            <div><dt className="text-[11px] text-ink-3">Occasion</dt><dd className="mt-0.5 font-medium">{created.occasion}</dd></div>
            <div><dt className="text-[11px] text-ink-3">Date</dt><dd className="mt-0.5 font-medium">{dateLabel(created.eventDate)}</dd></div>
            <div><dt className="text-[11px] text-ink-3">Package</dt><dd className="mt-0.5 font-medium">{created.packageName}</dd></div>
            <div><dt className="text-[11px] text-ink-3">Value</dt><dd className="mt-0.5 font-medium">{inr(created.amount)}</dd></div>
          </dl>
        </Panel>
        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink to="/bookings">Open My bookings</ButtonLink>
          <ButtonLink to="/" variant="secondary">Keep browsing</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1040px]">
      <Link to={`/photographers/${detail.slug}`} className="inline-flex items-center gap-1.5 text-[12px] text-ink-2 hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back to {detail.business}
      </Link>
      <h1 className="mt-3 text-[32px] leading-tight sm:text-[38px]">Request a booking</h1>
      <p className="mt-1.5 text-[13px] text-ink-2">
        No payment now. The studio checks the date and responds; Oviyam charges the studio on confirmed jobs.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[1.25fr_0.75fr]">
        <Panel>
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              setError(null);
              if (form.eventDate < today) {
                setError("Choose today or a future date.");
                return;
              }
              submit.mutate();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Occasion" htmlFor="occasion">
                <Select
                  id="occasion"
                  value={form.occasion}
                  onChange={(event) => setForm({ ...form, occasion: event.target.value })}
                >
                  {OCCASIONS.map((occasion) => <option key={occasion}>{occasion}</option>)}
                </Select>
              </Field>
              <Field label="Preferred date" htmlFor="date">
                <Input
                  id="date"
                  type="date"
                  min={today}
                  value={form.eventDate}
                  onChange={(event) => setForm({ ...form, eventDate: event.target.value })}
                />
              </Field>
            </div>

            <fieldset>
              <legend className="text-[13px] font-semibold text-ink">Package</legend>
              <div className="mt-2 space-y-2">
                {detail.packages.map((pkg) => {
                  const active = selected?.id === pkg.id;
                  return (
                    <label
                      key={pkg.id}
                      className={cn(
                        "flex cursor-pointer items-start justify-between gap-3 rounded-[10px] border px-3.5 py-3 transition-colors",
                        active ? "border-ink bg-paper" : "border-line hover:border-line-strong",
                      )}
                    >
                      <span className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="package"
                          className="mt-1 h-3.5 w-3.5 accent-ink"
                          checked={active}
                          onChange={() => setForm({ ...form, packageId: pkg.id })}
                        />
                        <span>
                          <span className="block text-[13px] font-semibold text-ink">{pkg.name}</span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-2">{pkg.note}</span>
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] font-semibold">{inr(pkg.price)}</span>
                    </label>
                  );
                })}
                {detail.packages.length === 0 && (
                  <p className="text-[12px] text-ink-2">The studio will quote after receiving your request.</p>
                )}
              </div>
            </fieldset>

            <Field
              label="Notes for the studio"
              htmlFor="note"
              hint="Venue, timings, a shot list, or the shoot location you liked."
            >
              <Textarea
                id="note"
                value={form.note}
                onChange={(event) => setForm({ ...form, note: event.target.value })}
                placeholder="Morning muhurtham at home, 9–11 am. We would like a few family groups."
              />
            </Field>

            <fieldset>
              <legend className="text-[13px] font-semibold text-ink">Album after the shoot</legend>
              <p className="mt-0.5 text-[11px] text-ink-3">
                You can change this after the shoot. It helps the studio plan.
              </p>
              <div className="mt-2 space-y-2">
                {(["discuss", "oviyam", "photographer"] as const).map((option) => (
                  <label
                    key={option}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-[10px] border px-3.5 py-2.5 text-[12px]",
                      form.albumPreference === option ? "border-ink bg-paper" : "border-line",
                      option === "photographer" && !detail.album.enabled && "opacity-60",
                    )}
                  >
                    <input
                      type="radio"
                      name="album"
                      className="mt-0.5 h-3.5 w-3.5 accent-ink"
                      checked={form.albumPreference === option}
                      onChange={() => setForm({ ...form, albumPreference: option })}
                      disabled={option === "photographer" && !detail.album.enabled}
                    />
                    <span>
                      <span className="block font-medium text-ink">{ALBUM_PREFERENCE_LABELS[option]}</span>
                      {option === "photographer" && !detail.album.enabled && (
                        <span className="block text-[11px] text-ink-3">This studio has not enabled album services.</span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {error && (
              <p className="rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] font-medium text-temple" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" block loading={submit.isPending}>
              Send booking request
            </Button>
          </form>
        </Panel>

        <aside className="md:sticky md:top-[92px] md:self-start">
          <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
            <PhotoFrame src={detail.portfolio[0]?.url} alt={detail.business} ratio="3/2" label={detail.business} className="rounded-none" />
            <div className="p-4">
              <p className="font-display text-[20px] leading-tight">{detail.business}</p>
              <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-3">
                <MapPin className="h-3 w-3" aria-hidden />
                {detail.areas.join(" · ")}
              </p>
              <div className="mt-4 border-t border-line pt-3 text-[12px]">
                <div className="flex justify-between gap-3">
                  <span className="text-ink-3">Package</span>
                  <span className="font-medium text-ink">{selected?.name ?? "On request"}</span>
                </div>
                <div className="mt-1.5 flex justify-between gap-3">
                  <span className="text-ink-3">Value</span>
                  <span className="font-semibold text-ink">{selected ? inr(selected.price) : "—"}</span>
                </div>
                <div className="mt-1.5 flex justify-between gap-3">
                  <span className="text-ink-3">Date</span>
                  <span className="flex items-center gap-1 font-medium text-ink">
                    <CalendarDays className="h-3 w-3 text-ink-3" aria-hidden />
                    {dateLabel(form.eventDate)}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
                Nothing is charged today. Browsing and requesting are free.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
