import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AlbumOrderDto, BookingDto, BookingStatus } from "@oviyam/shared";
import { CalendarDays, MapPin } from "lucide-react";
import { get, post } from "../lib/api";
import { dateLabel, inr } from "../lib/format";
import { cn } from "../lib/cn";
import { Button, ButtonLink, Dialog, EmptyState, Panel, Skeleton, useToast } from "../components/ui";
import { BookingSteps, Kpi, StageTracker, StatusPill } from "../components/domain";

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

const ACTIVE_STATUSES: BookingStatus[] = ["requested", "accepted", "scheduled"];
const CLOSED_STATUSES: BookingStatus[] = ["declined", "cancelled"];

export function Bookings() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [choosing, setChoosing] = useState<BookingDto | null>(null);
  const [provider, setProvider] = useState<"oviyam" | "photographer">("oviyam");
  const [packageKey, setPackageKey] = useState("classic");
  const [photoCount, setPhotoCount] = useState("30");
  const [actionError, setActionError] = useState<string | null>(null);

  const bookings = useQuery({ queryKey: ["bookings"], queryFn: () => get<BookingDto[]>("/bookings") });
  const albums = useQuery({ queryKey: ["albums"], queryFn: () => get<AlbumOrderDto[]>("/albums") });
  const packages = useQuery({
    queryKey: ["packages"],
    queryFn: () => get<PackageInfo[]>("/meta/packages"),
    enabled: Boolean(choosing),
  });

  const orderFor = (bookingId: string) => (albums.data ?? []).find((order) => order.bookingId === bookingId);

  const chooseAlbum = useMutation({
    mutationFn: (booking: BookingDto) =>
      post<{ orderId: string; code: string }>(`/bookings/${booking.id}/album-choice`, {
        provider,
        packageId: provider === "oviyam" ? packageKey : undefined,
        photosSelected: Number(photoCount) || 30,
      }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      toast.push({ title: "Album path started", body: `${data.code} is now in progress.` });
      setChoosing(null);
      navigate(`/albums/${data.orderId}`);
    },
    onError: (error: unknown) =>
      setActionError(error instanceof Error ? error.message : "Could not start the album"),
  });

  const cancel = useMutation({
    mutationFn: (booking: BookingDto) =>
      post(`/bookings/${booking.id}/transition`, { to: "cancelled" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast.push({ title: "Booking cancelled", body: "The studio has been notified." });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not cancel", body: error instanceof Error ? error.message : undefined }),
  });

  function openAlbumChoice(booking: BookingDto) {
    setChoosing(booking);
    setProvider("oviyam");
    setPackageKey("classic");
    setPhotoCount("30");
    setActionError(null);
  }

  if (bookings.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[980px] space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-56 w-full rounded-[14px]" />
        <Skeleton className="h-56 w-full rounded-[14px]" />
      </div>
    );
  }

  const items = bookings.data ?? [];
  const active = items.filter((booking) => ACTIVE_STATUSES.includes(booking.status));
  const completed = items.filter((booking) => booking.status === "shoot_completed");
  const closed = items.filter((booking) => CLOSED_STATUSES.includes(booking.status));
  const albumsInProgress = (albums.data ?? []).filter((order) => order.stage !== "receipt_confirmed");
  const bookedValue = [...active, ...completed].reduce((sum, booking) => sum + booking.amount, 0);
  const cancellingId = cancel.isPending ? cancel.variables?.id : undefined;
  const groups: { title: string; items: BookingDto[]; hint?: string; muted?: boolean }[] = [
    { title: "In progress", items: active },
    {
      title: "Shoots completed",
      items: completed,
      hint: "Choose who makes the album, then follow the proof from here.",
    },
    { title: "Closed", items: closed, muted: true },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="mx-auto w-full max-w-[980px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-marigold-deep">Customer workspace</p>
          <h1 className="mt-1 text-[32px] leading-tight sm:text-[38px]">My bookings</h1>
          <p className="mt-1.5 text-[13px] text-ink-2">
            {items.length === 0
              ? "Your first request starts here."
              : `${active.length} active · ${completed.length} completed · ${closed.length} closed`}
          </p>
        </div>
        <ButtonLink to="/" variant="secondary" size="sm">
          Find another studio
        </ButtonLink>
      </div>

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No bookings yet"
            body="Choose a verified studio, send a request with your date and package, and the shoot tracker will appear here."
            action={<ButtonLink to="/">Browse photographers</ButtonLink>}
          />
        </div>
      ) : (
        <>
          <Panel className="mt-5">
            <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-4">
              <Kpi
                label="Active bookings"
                value={active.length}
                note={active.length ? "Requested, accepted or scheduled" : "Nothing in progress"}
              />
              <Kpi
                label="Shoots completed"
                value={completed.length}
                note={completed.length ? "Album decision may be next" : "None yet"}
              />
              <Kpi
                label="Albums in progress"
                value={albumsInProgress.length}
                note={albumsInProgress.length ? "Design, print or delivery" : "No open albums"}
              />
              <Kpi label="Booked value" value={inr(bookedValue)} note="Active and completed shoots" />
            </div>
          </Panel>

          <div className="mt-6 space-y-7">
            {groups.map((group) => (
              <BookingGroup
                key={group.title}
                title={group.title}
                count={group.items.length}
                hint={group.hint}
                muted={group.muted}
              >
                {group.items.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    order={orderFor(booking.id)}
                    cancelling={cancellingId === booking.id}
                    onChoose={openAlbumChoice}
                    onCancel={cancel.mutate}
                  />
                ))}
              </BookingGroup>
            ))}
          </div>
        </>
      )}

      <Dialog
        open={Boolean(choosing)}
        onOpenChange={(open) => !open && setChoosing(null)}
        title="Who should make your album?"
        description={
          choosing
            ? `${choosing.code} · ${choosing.occasion} with ${choosing.photographer.business}`
            : undefined
        }
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setChoosing(null)}>Not now</Button>
            <Button
              loading={chooseAlbum.isPending}
              onClick={() => choosing && chooseAlbum.mutate(choosing)}
            >
              Start the album
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div
            className={cn(
              "rounded-[14px] border p-4 text-left transition-colors",
              provider === "oviyam" ? "border-ink bg-paper" : "border-line hover:border-ink-3",
            )}
          >
            <button
              type="button"
              onClick={() => setProvider("oviyam")}
              aria-pressed={provider === "oviyam"}
              className="block w-full text-left"
            >
              <p className="text-[13px] font-semibold text-ink">Oviyam album service</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-2">
                A designer builds the proof, you approve it, we manage printing and delivery.
              </p>
            </button>
            <div className="mt-3 space-y-2" role="radiogroup" aria-label="Oviyam album package">
              {(packages.data ?? []).map((pkg) => {
                const selected = provider === "oviyam" && packageKey === pkg.key;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setProvider("oviyam");
                      setPackageKey(pkg.key);
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-baseline justify-between gap-2 rounded-[9px] border px-3 py-2 text-left",
                      selected ? "border-ink bg-surface" : "border-line bg-surface/60",
                    )}
                  >
                    <span>
                      <span className="block text-[12px] font-semibold text-ink">{pkg.name}</span>
                      <span className="block text-[10px] text-ink-3">{pkg.size} · {pkg.pages} pages</span>
                    </span>
                    <span className="text-[12px] font-semibold text-ink">{inr(pkg.price)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProvider("photographer")}
            aria-pressed={provider === "photographer"}
            className={cn(
              "rounded-[14px] border p-4 text-left transition-colors",
              provider === "photographer" ? "border-ink bg-paper" : "border-line hover:border-ink-3",
            )}
          >
            <p className="text-[13px] font-semibold text-ink">The photographer</p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-2">
              Your studio designs the album and arranges printing. They must accept the request first.
            </p>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
              {choosing?.photographer.canDesign
                ? "This studio has album services enabled on its published profile."
                : "This studio has not enabled album services — Oviyam is the available choice."}
            </p>
            {!choosing?.photographer.canDesign && (
              <p className="mt-2 text-[11px] font-medium text-temple">
                Not available for this studio.
              </p>
            )}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="block w-32">
            <span className="mb-1 block text-[12px] font-semibold text-ink">Photos to include</span>
            <input
              className="field"
              type="number"
              min={1}
              max={2000}
              value={photoCount}
              onChange={(event) => setPhotoCount(event.target.value)}
            />
          </label>
          <p className="text-[11px] text-ink-3">Your studio will share the selected photographs.</p>
        </div>

        {actionError && (
          <p className="mt-3 rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] font-medium text-temple" role="alert">
            {actionError}
          </p>
        )}
      </Dialog>
    </div>
  );
}

function BookingGroup({
  title,
  count,
  hint,
  muted,
  children,
}: {
  title: string;
  count: number;
  hint?: string;
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[20px]">{title}</h2>
        <span className="text-[11px] text-ink-3">{count}</span>
      </div>
      {hint && <p className="mt-0.5 text-[12px] text-ink-2">{hint}</p>}
      <div className={cn("mt-3 space-y-3", muted && "opacity-90")}>{children}</div>
    </section>
  );
}

function BookingCard({
  booking,
  order,
  cancelling,
  onChoose,
  onCancel,
}: {
  booking: BookingDto;
  order?: AlbumOrderDto;
  cancelling: boolean;
  onChoose: (booking: BookingDto) => void;
  onCancel: (booking: BookingDto) => void;
}) {
  const canChoose = booking.status === "shoot_completed" && !booking.albumProvider && !order;
  const canCancel = booking.status === "requested" || booking.status === "accepted";
  const nextStep =
    booking.status === "requested"
      ? "Waiting for the studio to accept your request."
      : booking.status === "accepted"
        ? "The studio accepted. They will confirm the shoot schedule next."
        : booking.status === "scheduled"
          ? "Your shoot is scheduled. The studio will share final details before the day."
          : booking.status === "shoot_completed"
            ? "Your shoot is complete. The studio is preparing your album options."
            : null;

  return (
    <article className="surface overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
            {booking.code}
            <StatusPill status={booking.status} />
          </p>
          <h3 className="mt-1.5 font-display text-[21px] leading-tight">
            {booking.occasion} with {booking.photographer.business || booking.photographer.name}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-2">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 text-ink-3" aria-hidden />
              {dateLabel(booking.eventDate)}
            </span>
            <span>{booking.packageName}</span>
            <span className="font-semibold text-ink">{inr(booking.amount)}</span>
          </p>
        </div>
      </div>

      <div className="grid gap-5 px-5 py-4 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <BookingSteps status={booking.status} />
          {booking.note && (
            <p className="mt-3 rounded-[10px] bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink-2">
              “{booking.note}”
            </p>
          )}
          <p className="mt-3 flex items-center gap-1 text-[11px] text-ink-3">
            <MapPin className="h-3 w-3" aria-hidden />
            Studio base · {booking.photographer.name}
          </p>
        </div>

        <div className="rounded-[12px] border border-line bg-paper/50 p-3.5">
          {canChoose ? (
            <>
              <p className="text-[12px] font-semibold text-ink">Your shoot is complete</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-2">
                Decide who makes the album. Oviyam&apos;s designers handle everything, or the
                studio can make it.
              </p>
              <Button size="sm" className="mt-3" onClick={() => onChoose(booking)}>
                Choose the album
              </Button>
            </>
          ) : order ? (
            <>
              <p className="text-[12px] font-semibold text-ink">
                {order.provider === "oviyam" ? "Oviyam album" : "Studio album"} · {order.code}
              </p>
              <div className="mt-3">
                <StageTracker
                  provider={order.provider}
                  stage={order.stage}
                  history={order.stageHistory}
                />
              </div>
              <ButtonLink to={`/albums/${order.id}`} size="sm" variant="secondary" className="mt-3">
                Open album order
              </ButtonLink>
            </>
          ) : nextStep ? (
            <>
              <p className="text-[12px] font-semibold text-ink">Next step</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{nextStep}</p>
              {canCancel && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2 px-0 text-temple hover:bg-transparent hover:underline"
                  onClick={() => onCancel(booking)}
                  loading={cancelling}
                >
                  Cancel request
                </Button>
              )}
            </>
          ) : (
            <p className="text-[12px] leading-relaxed text-ink-2">
              This booking is closed. Browse other studios when you are ready.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
