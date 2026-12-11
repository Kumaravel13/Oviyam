import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ALBUM_PREFERENCE_LABELS,
  CATEGORIES,
  WORKSPACE_ADDRESS_LABELS,
  WORKSPACE_TYPE_LABELS,
  WORKSPACE_TYPES,
  type AlbumOrderDto,
  type BookingDto,
  type PhotographerDetail,
  type PhotographerThreadDto,
} from "@oviyam/shared";
import {
  Check,
  Clock,
  ExternalLink,
  FolderUp,
  ImagePlus,
  Lock,
  Send,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { del, get, patch, post } from "../lib/api";
import { dateLabel, inr } from "../lib/format";
import { cn } from "../lib/cn";
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  Input,
  Panel,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from "../components/ui";
import { Kpi, PhotoFrame, StageTracker, StatusPill, UploadButton } from "../components/domain";

interface UpdateRequest {
  id: string;
  status: "pending" | "published" | "rejected";
  submittedAt: string;
  reviewNote?: string;
  changedFields: { label: string; from: string; to: string }[];
}

const sections = [
  { key: "overview", label: "Overview" },
  { key: "requests", label: "Requests & shoots" },
  { key: "handover", label: "Photo handover" },
  { key: "albums", label: "Albums" },
  { key: "profile", label: "Portfolio & profile" },
  { key: "packages", label: "Packages" },
  { key: "earnings", label: "Earnings" },
  { key: "desk", label: "Admin desk" },
];

export function Studio() {
  const [params, setParams] = useSearchParams();
  const section = params.get("section") ?? "overview";
  const queryClient = useQueryClient();
  const toast = useToast();

  const profile = useQuery({
    queryKey: ["photographer", "me"],
    queryFn: () => get<PhotographerDetail>("/photographers/me"),
    retry: false,
  });
  const requests = useQuery({
    queryKey: ["update-requests"],
    queryFn: () => get<UpdateRequest[]>("/photographers/me/update-requests"),
    enabled: profile.isSuccess,
  });
  const bookings = useQuery({ queryKey: ["bookings"], queryFn: () => get<BookingDto[]>("/bookings") });
  const albums = useQuery({ queryKey: ["albums"], queryFn: () => get<AlbumOrderDto[]>("/albums") });

  const transition = useMutation({
    mutationFn: ({ id, to }: { id: string; to: string }) =>
      post(`/bookings/${id}/transition`, { to }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast.push({ title: "Booking updated" });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not update the booking", body: error instanceof Error ? error.message : undefined }),
  });

  if (profile.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1150px] space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-[14px]" />
        <Skeleton className="h-52 w-full rounded-[14px]" />
      </div>
    );
  }

  if (profile.isError || !profile.data) {
    return (
      <div className="mx-auto w-full max-w-[680px] py-10">
        <Panel>
          <h1 className="text-[28px]">No studio profile yet</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
            This account is a photographer but has not completed the studio application. Apply once and an
            administrator will review it.
          </p>
          <div className="mt-5">
            <a
              href="/join"
              className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-[13px] font-semibold text-on-primary"
            >
              Complete the application
            </a>
          </div>
        </Panel>
      </div>
    );
  }

  const studio = profile.data;
  const studioBookings = bookings.data ?? [];
  const studioAlbums = albums.data ?? [];
  const latestRequest = requests.data?.[0];
  const profileStatus = latestRequest?.status;

  function refreshProfile() {
    void queryClient.invalidateQueries({ queryKey: ["photographer", "me"] });
    void queryClient.invalidateQueries({ queryKey: ["update-requests"] });
  }

  return (
    <div className="mx-auto w-full max-w-[1150px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[11px] text-ink-3">
            {studio.slug} <StatusPill status={studio.status} />
          </p>
          <h1 className="mt-1 text-[32px] leading-tight sm:text-[38px]">{studio.business}</h1>
          <p className="mt-1 text-[13px] text-ink-2">
            {[studio.city, ...studio.areas.filter((area) => area !== studio.city)].join(" · ")} · next available{" "}
            {studio.nextAvailable ?? "on request"}
          </p>
        </div>
        <Link to={`/photographers/${studio.slug}`} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-2 hover:text-ink">
          View public profile <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      {studio.status === "pending" && (
        <div className="mt-4 rounded-[12px] border border-marigold/40 bg-marigold-soft px-4 py-3 text-[12px] leading-relaxed text-ink-2">
          Your studio is awaiting admin verification. You can prepare packages and portfolio now; nothing is
          public until it is verified.
        </div>
      )}
      {studio.status === "rejected" && (
        <div className="mt-4 rounded-[12px] border border-temple/30 bg-temple-soft px-4 py-3 text-[12px] leading-relaxed text-temple">
          The application needs changes before it can go live.{" "}
          <Link to="/join" className="font-semibold underline underline-offset-2">
            Correct the details and resubmit
          </Link>{" "}
          to return it to the admin verification queue.
        </div>
      )}

      <nav className="mt-5 flex flex-wrap gap-1 border-b border-line pb-1" aria-label="Studio sections">
        {sections.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setParams(item.key === "overview" ? {} : { section: item.key }, { replace: true })}
            aria-current={section === item.key ? "page" : undefined}
            className={cn(
              "border-b-2 px-3 py-2 text-[12px] font-semibold transition-colors",
              section === item.key
                ? "border-marigold text-ink"
                : "border-transparent text-ink-3 hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {section === "overview" && (
          <Overview
            studio={studio}
            bookings={studioBookings}
            albums={studioAlbums}
            onAccept={(id) => transition.mutate({ id, to: "accepted" })}
            onDecline={(id) => transition.mutate({ id, to: "declined" })}
            profileStatus={profileStatus}
          />
        )}
        {section === "requests" && (
          <Requests
            bookings={studioBookings}
            busy={transition.isPending}
            onTransition={(id, to) => transition.mutate({ id, to })}
          />
        )}
        {section === "handover" && <Handover bookings={studioBookings} />}
        {section === "albums" && <Albums studio={studio} albums={studioAlbums} />}
        {section === "profile" && (
          <ProfileSection studio={studio} latest={latestRequest} onSaved={refreshProfile} />
        )}
        {section === "packages" && <PackagesSection studio={studio} onSaved={refreshProfile} />}
        {section === "earnings" && <Earnings studio={studio} bookings={studioBookings} />}
        {section === "desk" && <Desk studio={studio} />}
      </div>
    </div>
  );
}

/* ── Overview ────────────────────────────────────────────────────────── */
function Overview({
  studio,
  bookings,
  albums,
  onAccept,
  onDecline,
  profileStatus,
}: {
  studio: PhotographerDetail;
  bookings: BookingDto[];
  albums: AlbumOrderDto[];
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
  profileStatus?: string;
}) {
  const requested = bookings.filter((booking) => booking.status === "requested");
  const upcoming = bookings.filter((booking) => ["accepted", "scheduled"].includes(booking.status));
  const completed = bookings.filter((booking) => booking.status === "shoot_completed");
  const activeAlbums = albums.filter((order) => order.stage !== "receipt_confirmed");
  const completedValue = completed.reduce((sum, booking) => sum + booking.amount, 0);

  return (
    <div className="space-y-5">
      <Panel>
        <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          <Kpi label="New requests" value={requested.length} note={requested.length ? "Waiting on you" : "All answered"} />
          <Kpi label="Upcoming shoots" value={upcoming.length} />
          <Kpi label="Completed shoots" value={completed.length} />
          <Kpi label="Albums in progress" value={activeAlbums.length} />
          <Kpi label="Customers served" value={new Set(completed.map((b) => b.customer.id)).size} />
          <Kpi label="Completed value" value={inr(completedValue)} note="Booking estimate" />
        </div>
      </Panel>

      {requested.length > 0 && (
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[20px]">Waiting on you</h2>
            <span className="text-[11px] text-ink-3">{requested.length} new</span>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {requested.slice(0, 3).map((booking) => (
              <li key={booking.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-[13px] font-semibold text-ink">
                    {booking.customer.name} · {booking.occasion}
                  </p>
                  <p className="mt-0.5 text-[12px] text-ink-2">
                    {dateLabel(booking.eventDate)} · {booking.packageName} · {inr(booking.amount)}
                  </p>
                  {booking.note && <p className="mt-1 max-w-lg text-[12px] leading-relaxed text-ink-3">“{booking.note}”</p>}
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" onClick={() => onAccept(booking.id)}>Accept</Button>
                  <Button size="sm" variant="ghost" onClick={() => onDecline(booking.id)}>Decline</Button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <Panel>
          <h2 className="font-display text-[20px]">Studio snapshot</h2>
          <dl className="mt-3 space-y-2.5 text-[12px]">
            {[
              ["Workspace", WORKSPACE_TYPE_LABELS[studio.workspaceType] ?? studio.workspaceType],
              ["Portfolio", `${studio.portfolio.length} photographs`],
              ["Packages", `${studio.packages.length} listed`],
              ["Rating", studio.reviewsCount ? `${studio.rating.toFixed(1)} · ${studio.reviewsCount} reviews` : "New studio"],
              ["Album services", studio.album.enabled ? "Enabled" : "Not offered"],
              ["Profile changes", profileStatus ? profileStatus.replace(/_/g, " ") : "None submitted"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 border-b border-line pb-2 last:border-0">
                <dt className="text-ink-3">{label}</dt>
                <dd className="text-right font-medium capitalize text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel>
          <h2 className="font-display text-[20px]">Recent activity</h2>
          <ul className="mt-3 space-y-3">
            {bookings.slice(0, 3).map((booking) => (
              <li key={booking.id} className="flex items-start justify-between gap-3 border-b border-line pb-2.5 last:border-0 last:pb-0">
                <div>
                  <p className="text-[12px] font-semibold text-ink">{booking.customer.name}</p>
                  <p className="text-[11px] text-ink-2">{booking.occasion} · {dateLabel(booking.eventDate)}</p>
                </div>
                <StatusPill status={booking.status} />
              </li>
            ))}
            {bookings.length === 0 && <p className="text-[12px] text-ink-2">No bookings yet.</p>}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

/* ── Requests ────────────────────────────────────────────────────────── */
function Requests({
  bookings,
  busy,
  onTransition,
}: {
  bookings: BookingDto[];
  busy: boolean;
  onTransition: (id: string, to: string) => void;
}) {
  const grouped = {
    requested: bookings.filter((booking) => booking.status === "requested"),
    active: bookings.filter((booking) => ["accepted", "scheduled"].includes(booking.status)),
    closed: bookings.filter((booking) => ["shoot_completed", "declined", "cancelled"].includes(booking.status)),
  };

  return (
    <div className="space-y-5">
      <SectionGroup title="New requests" count={grouped.requested.length}>
        {grouped.requested.length === 0 && <p className="text-[12px] text-ink-2">No open requests. New ones appear here with the customer&apos;s note and album preference.</p>}
        {grouped.requested.map((booking) => (
          <RequestCard key={booking.id} booking={booking} busy={busy} onTransition={onTransition} />
        ))}
      </SectionGroup>
      <SectionGroup title="In progress" count={grouped.active.length}>
        {grouped.active.length === 0 && <p className="text-[12px] text-ink-2">Nothing scheduled right now.</p>}
        {grouped.active.map((booking) => (
          <RequestCard key={booking.id} booking={booking} busy={busy} onTransition={onTransition} />
        ))}
      </SectionGroup>
      <SectionGroup title="Closed" count={grouped.closed.length} collapsed>
        {grouped.closed.map((booking) => (
          <RequestCard key={booking.id} booking={booking} busy={busy} onTransition={onTransition} />
        ))}
      </SectionGroup>
    </div>
  );
}

function SectionGroup({
  title,
  count,
  children,
  collapsed,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
  collapsed?: boolean;
}) {
  return (
    <Panel>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[20px]">{title}</h2>
        <span className="text-[11px] text-ink-3">{count}</span>
      </div>
      <div className={cn("mt-3 space-y-3", collapsed && "opacity-90")}>{children}</div>
    </Panel>
  );
}

function RequestCard({
  booking,
  busy,
  onTransition,
}: {
  booking: BookingDto;
  busy: boolean;
  onTransition: (id: string, to: string) => void;
}) {
  return (
    <article className="rounded-[12px] border border-line bg-paper/45 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
            {booking.code} <StatusPill status={booking.status} />
          </p>
          <h3 className="mt-1 font-display text-[19px] leading-snug">
            {booking.customer.name} · {booking.occasion}
          </h3>
          <p className="mt-1 text-[12px] text-ink-2">
            {dateLabel(booking.eventDate)} · {booking.packageName} · {inr(booking.amount)}
          </p>
          <p className="mt-1 text-[11px] text-ink-3">
            Album preference: {ALBUM_PREFERENCE_LABELS[booking.albumPreference]}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {booking.status === "requested" && (
            <>
              <Button size="sm" disabled={busy} onClick={() => onTransition(booking.id, "accepted")}>Accept</Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => onTransition(booking.id, "declined")}>Decline</Button>
            </>
          )}
          {booking.status === "accepted" && (
            <Button size="sm" disabled={busy} onClick={() => onTransition(booking.id, "scheduled")}>
              Confirm schedule
            </Button>
          )}
          {booking.status === "scheduled" && (
            <Button size="sm" disabled={busy} onClick={() => onTransition(booking.id, "shoot_completed")}>
              Mark shoot completed
            </Button>
          )}
        </div>
      </div>
      {booking.note && (
        <p className="mt-3 rounded-[9px] bg-surface px-3 py-2 text-[12px] leading-relaxed text-ink-2">
          “{booking.note}”
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-3">
        <span>Sent {dateLabel(booking.createdAt)}</span>
        {booking.customer.phone && <span>Phone {booking.customer.phone}</span>}
        {booking.customer.email && <span>{booking.customer.email}</span>}
      </div>
    </article>
  );
}

/* ── Albums ──────────────────────────────────────────────────────────── */
function Albums({ studio, albums }: { studio: PhotographerDetail; albums: AlbumOrderDto[] }) {
  const managed = albums.filter((order) => order.provider === "photographer");
  const oviyam = albums.filter((order) => order.provider === "oviyam");

  return (
    <div className="space-y-5">
      <Panel>
        <h2 className="font-display text-[20px]">Your studio albums</h2>
        <p className="mt-0.5 text-[12px] text-ink-2">
          Requests from customers who chose your studio to design and print the album.
        </p>
        {managed.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No studio album requests"
              body={
                studio.album.enabled
                  ? "When a customer chooses your studio after a shoot, the request lands here."
                  : "Album services are switched off on your profile, so customers can only choose Oviyam. Enable them from Portfolio & profile."
              }
            />
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {managed.map((order) => (
              <li key={order.id} className="rounded-[12px] border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-[11px] text-ink-3">{order.code} <StatusPill status={order.stage} /></p>
                    <p className="mt-1 text-[13px] font-semibold text-ink">{order.customer.name} · {order.packageName}</p>
                    <p className="mt-0.5 text-[11px] text-ink-2">{order.photosSelected} photographs · created {dateLabel(order.createdAt)}</p>
                  </div>
                  <Link to={`/albums/${order.id}`} className="text-[12px] font-semibold text-marigold-deep hover:underline">
                    Open album
                  </Link>
                </div>
                <div className="mt-4">
                  <StageTracker provider={order.provider} stage={order.stage} history={order.stageHistory} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {oviyam.length > 0 && (
        <Panel>
          <h2 className="font-display text-[20px]">Oviyam album tracking</h2>
          <p className="mt-0.5 text-[12px] text-ink-2">
            Orders where Oviyam is designing and printing. Read-only for your studio; the status still flows back
            to your customer.
          </p>
          <ul className="mt-3 divide-y divide-line">
            {oviyam.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-[12px] font-semibold text-ink">{order.code} · {order.customer.name}</p>
                  <p className="mt-0.5 text-[11px] text-ink-2">{order.packageName} · {order.proofs.length} proofs</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={order.stage} />
                  <Link to={`/albums/${order.id}`} className="text-[11px] text-ink-2 underline hover:text-ink">View</Link>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

/* ── Profile ─────────────────────────────────────────────────────────── */
function ProfileSection({
  studio,
  latest,
  onSaved,
}: {
  studio: PhotographerDetail;
  latest?: UpdateRequest;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    business: studio.business,
    city: studio.city,
    areas: studio.areas.join(", "),
    categories: [...studio.categories],
    experience: String(studio.experience.replace(" years", "")),
    startingPrice: String(studio.startingPrice),
    workspaceType: studio.workspaceType,
    bio: studio.bio,
    phone: studio.phone ?? "",
    address: studio.address ?? "",
    nextAvailable: studio.nextAvailable ?? "",
    albumEnabled: studio.album.enabled,
    canDesign: studio.album.canDesign,
    canPrint: studio.album.canPrint,
  });
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const save = useMutation({
    mutationFn: () =>
      post("/photographers/me/update-request", {
        business: form.business,
        workspaceType: form.workspaceType,
        city: form.city,
        areas: form.areas.split(",").map((area) => area.trim()).filter(Boolean),
        categories: form.categories,
        experience: Number(form.experience),
        startingPrice: Number(form.startingPrice),
        bio: form.bio,
        phone: form.phone || undefined,
        address: form.address || undefined,
        nextAvailable: form.nextAvailable || undefined,
        album: {
          enabled: form.albumEnabled,
          canDesign: form.albumEnabled && form.canDesign,
          canPrint: form.albumEnabled && form.canPrint,
        },
      }),
    onSuccess: () => {
      setOpen(false);
      onSaved();
      toast.push({ title: "Sent for approval", body: "Your public profile stays unchanged until an admin publishes it." });
    },
    onError: (mutationError: unknown) =>
      setError(mutationError instanceof Error ? mutationError.message : "Could not submit the changes"),
  });

  const addPortfolio = useMutation({
    mutationFn: (mediaId: string) => post<PhotographerDetail>("/photographers/me/portfolio", { mediaId }),
    onSuccess: () => {
      onSaved();
      toast.push({ title: "Portfolio updated" });
    },
    onError: (mutationError: unknown) =>
      toast.push({ tone: "error", title: "Could not add the photograph", body: mutationError instanceof Error ? mutationError.message : undefined }),
  });

  const removePortfolio = useMutation({
    mutationFn: (id: string) => del<PhotographerDetail>(`/photographers/me/portfolio/${id}`),
    onSuccess: () => {
      onSaved();
      toast.push({ title: "Photograph removed" });
    },
  });

  return (
    <div className="space-y-5">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[20px]">Public profile</h2>
            <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">
              Profile fields and album capability go to admin for review. Portfolio and packages save
              immediately.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {latest && <StatusPill status={latest.status} />}
            <Button size="sm" onClick={() => setOpen(true)}>Update your profile</Button>
          </div>
        </div>

        {latest && (
          <div className="mt-4 rounded-[10px] border border-line bg-paper/60 px-3.5 py-2.5 text-[12px] text-ink-2">
            <p className="font-medium text-ink">
              Last request {latest.status === "pending" ? "is waiting for admin review" : latest.status === "published" ? "was published" : "was rejected"}
            </p>
            <p className="mt-0.5">Submitted {dateLabel(latest.submittedAt)} · {latest.changedFields.length} field(s)</p>
            {latest.reviewNote && <p className="mt-1 text-temple">“{latest.reviewNote}”</p>}
          </div>
        )}

        <dl className="mt-5 grid gap-4 border-t border-line pt-4 text-[12px] sm:grid-cols-3">
          <div><dt className="text-ink-3">Studio</dt><dd className="mt-0.5 font-medium text-ink">{studio.business}</dd></div>
          <div>
            <dt className="text-ink-3">Works as</dt>
            <dd className="mt-0.5 font-medium text-ink">
              {WORKSPACE_TYPE_LABELS[studio.workspaceType] ?? studio.workspaceType}
            </dd>
          </div>
          <div>
            <dt className="text-ink-3">
              {WORKSPACE_ADDRESS_LABELS[studio.workspaceType] ?? "Address"}
            </dt>
            <dd className="mt-0.5 font-medium text-ink">{studio.address || "—"}</dd>
          </div>
          <div><dt className="text-ink-3">Areas</dt><dd className="mt-0.5 font-medium text-ink">{studio.areas.join(", ")}</dd></div>
          <div><dt className="text-ink-3">Categories</dt><dd className="mt-0.5 font-medium text-ink">{studio.categories.join(", ")}</dd></div>
          <div><dt className="text-ink-3">Experience</dt><dd className="mt-0.5 font-medium text-ink">{studio.experience}</dd></div>
          <div><dt className="text-ink-3">Starting price</dt><dd className="mt-0.5 font-medium text-ink">{inr(studio.startingPrice)}</dd></div>
          <div><dt className="text-ink-3">Album services</dt><dd className="mt-0.5 font-medium text-ink">{studio.album.enabled ? [studio.album.canDesign && "design", studio.album.canPrint && "print"].filter(Boolean).join(" · ") || "Enabled" : "Not offered"}</dd></div>
        </dl>
        <p className="mt-4 max-w-[70ch] text-[13px] leading-relaxed text-ink-2">{studio.bio}</p>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[20px]">Portfolio</h2>
            <p className="mt-0.5 text-[12px] text-ink-2">Upload real work. The first image becomes your cover.</p>
          </div>
          <UploadButton
            kind="portfolio"
            label="Upload photograph"
            onUploaded={(media) => addPortfolio.mutate(media.id)}
          />
        </div>
        {studio.portfolio.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<ImagePlus className="h-5 w-5" />}
              title="No portfolio images yet"
              body="Upload four to six of your best photographs. Customers choose studios by the work they see first."
            />
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {studio.portfolio.map((item) => (
              <div key={item.id} className="group relative">
                <PhotoFrame src={item.url} alt={item.alt ?? "Portfolio photograph"} ratio="3/2" />
                <button
                  type="button"
                  onClick={() => removePortfolio.mutate(item.id)}
                  className="absolute right-2 top-2 rounded-full bg-ink/80 p-1.5 text-paper opacity-100 transition-opacity hover:bg-temple focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                  aria-label="Remove photograph"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Update your profile"
        description="Changes are compared field by field and published only after admin approval."
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={save.isPending} onClick={() => { setError(null); save.mutate(); }}>
              Save & send for review
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Studio name" htmlFor="p-business" className="sm:col-span-2">
            <Input id="p-business" value={form.business} onChange={(event) => setForm({ ...form, business: event.target.value })} />
          </Field>
          <Field label="Works as" htmlFor="p-workspace" hint="Admin reviews this change before it is public.">
            <Select
              id="p-workspace"
              value={form.workspaceType}
              onChange={(event) =>
                setForm({ ...form, workspaceType: event.target.value as typeof form.workspaceType })
              }
            >
              {WORKSPACE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {WORKSPACE_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="City" htmlFor="p-city">
            <Input id="p-city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} />
          </Field>
          <Field label="Service areas" htmlFor="p-areas" hint="Comma separated.">
            <Input id="p-areas" value={form.areas} onChange={(event) => setForm({ ...form, areas: event.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <p className="text-[13px] font-semibold text-ink">Categories</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CATEGORIES.map((category) => {
                const active = form.categories.includes(category);
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setForm({
                        ...form,
                        categories: active
                          ? form.categories.filter((item) => item !== category)
                          : [...form.categories, category],
                      })
                    }
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-[11px] font-medium",
                      active ? "border-primary bg-primary text-on-primary" : "border-line text-ink-2",
                    )}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>
          <Field label="Experience (years)" htmlFor="p-exp">
            <Input id="p-exp" type="number" min={0} value={form.experience} onChange={(event) => setForm({ ...form, experience: event.target.value })} />
          </Field>
          <Field label="Starting price (₹)" htmlFor="p-price">
            <Input id="p-price" type="number" min={0} value={form.startingPrice} onChange={(event) => setForm({ ...form, startingPrice: event.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="p-phone">
            <Input id="p-phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </Field>
          <Field label="Next available" htmlFor="p-next">
            <Input id="p-next" value={form.nextAvailable} onChange={(event) => setForm({ ...form, nextAvailable: event.target.value })} />
          </Field>
          <Field
            label={WORKSPACE_ADDRESS_LABELS[form.workspaceType] ?? "Address"}
            htmlFor="p-address"
            className="sm:col-span-2"
            hint="Only sent for review if changed. Admin checks the full address."
          >
            <Input id="p-address" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
          </Field>
          <Field label="Introduction" htmlFor="p-bio" className="sm:col-span-2">
            <Textarea id="p-bio" value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} />
          </Field>
        </div>
        <div className="mt-4 rounded-[12px] border border-line bg-paper/60 p-4">
          <label className="flex items-center gap-2.5 text-[13px] font-semibold text-ink">
            <input
              type="checkbox"
              checked={form.albumEnabled}
              onChange={(event) =>
                setForm({
                  ...form,
                  albumEnabled: event.target.checked,
                  canDesign: event.target.checked && form.canDesign,
                  canPrint: event.target.checked && form.canPrint,
                })
              }
              className="h-4 w-4 accent-ink"
            />
            Offer album services
          </label>
          <div className="mt-2 space-y-1.5 pl-6 text-[12px] text-ink-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                disabled={!form.albumEnabled}
                checked={form.albumEnabled && form.canDesign}
                onChange={(event) => setForm({ ...form, canDesign: event.target.checked })}
                className="h-4 w-4 accent-ink"
              />
              I can design albums
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                disabled={!form.albumEnabled}
                checked={form.albumEnabled && form.canPrint}
                onChange={(event) => setForm({ ...form, canPrint: event.target.checked })}
                className="h-4 w-4 accent-ink"
              />
              I can arrange printing
            </label>
          </div>
        </div>
        {error && <p className="mt-3 rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] text-temple" role="alert">{error}</p>}
      </Dialog>
    </div>
  );
}

/* ── Packages ────────────────────────────────────────────────────────── */
function PackagesSection({ studio, onSaved }: { studio: PhotographerDetail; onSaved: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState({ name: "", price: "25000", note: "" });
  const [nextAvailable, setNextAvailable] = useState(studio.nextAvailable ?? "");

  const add = useMutation({
    mutationFn: () => post("/photographers/me/packages", { name: draft.name, price: Number(draft.price), note: draft.note }),
    onSuccess: () => {
      setDraft({ name: "", price: "25000", note: "" });
      onSaved();
      toast.push({ title: "Package added", body: "Customers see it immediately." });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not add the package", body: error instanceof Error ? error.message : undefined }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/photographers/me/packages/${id}`),
    onSuccess: () => {
      onSaved();
      toast.push({ title: "Package removed" });
    },
  });

  const availability = useMutation({
    mutationFn: () => patch("/photographers/me/availability", { nextAvailable }),
    onSuccess: () => {
      onSaved();
      toast.push({ title: "Availability updated" });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not update availability", body: error instanceof Error ? error.message : undefined }),
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
      <Panel>
        <h2 className="font-display text-[20px]">Service packages</h2>
        <p className="mt-0.5 text-[12px] text-ink-2">Packages save immediately; customers choose one when requesting.</p>
        <ul className="mt-4 space-y-2">
          {studio.packages.map((pkg) => (
            <li key={pkg.id} className="flex items-start justify-between gap-3 rounded-[10px] border border-line px-3.5 py-3">
              <div>
                <p className="text-[13px] font-semibold text-ink">{pkg.name}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">{pkg.note || "No description"}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[13px] font-semibold">{inr(pkg.price)}</span>
                <button
                  type="button"
                  onClick={() => remove.mutate(pkg.id)}
                  className="rounded-full p-1.5 text-ink-3 hover:bg-temple-soft hover:text-temple"
                  aria-label={`Remove ${pkg.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
          {studio.packages.length === 0 && <p className="text-[12px] text-ink-2">No packages yet. Add your first below.</p>}
        </ul>

        <div className="mt-5 border-t border-line pt-4">
          <p className="text-[13px] font-semibold text-ink">Add a package</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Field label="Name" htmlFor="pkg-name">
              <Input id="pkg-name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Silver day" />
            </Field>
            <Field label="Price (₹)" htmlFor="pkg-price">
              <Input id="pkg-price" type="number" min={0} value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} />
            </Field>
            <Field label="What is included" htmlFor="pkg-note" className="sm:col-span-2">
              <Input id="pkg-note" value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} placeholder="1 day · 2 photographers · 200 edited photos" />
            </Field>
          </div>
          <Button
            className="mt-3"
            size="sm"
            loading={add.isPending}
            disabled={draft.name.trim().length < 2}
            onClick={() => add.mutate()}
          >
            Add package
          </Button>
        </div>
      </Panel>

      <Panel>
        <h2 className="font-display text-[20px]">Availability</h2>
        <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">
          A single next-available note, shown on your profile and cards. A full calendar is on the roadmap.
        </p>
        <Field label="Next available" htmlFor="next" className="mt-3">
          <Input id="next" value={nextAvailable} onChange={(event) => setNextAvailable(event.target.value)} placeholder="20 Nov 2026" />
        </Field>
        <Button size="sm" className="mt-3" variant="secondary" loading={availability.isPending} onClick={() => availability.mutate()}>
          <Clock className="h-3.5 w-3.5" /> Save availability
        </Button>

        <div className="mt-5 border-t border-line pt-4">
          <h3 className="font-display text-[18px]">Confirmed dates</h3>
          <p className="mt-1 text-[12px] text-ink-2">
            See Requests &amp; shoots for the live schedule.
          </p>
        </div>
      </Panel>
    </div>
  );
}


/* ── Earnings ────────────────────────────────────────────────────────── */
function Earnings({ studio, bookings }: { studio: PhotographerDetail; bookings: BookingDto[] }) {
  const completed = bookings.filter((booking) => booking.status === "shoot_completed");
  const upcoming = bookings.filter((booking) => ["accepted", "scheduled"].includes(booking.status));
  const completedValue = completed.reduce((sum, booking) => sum + booking.amount, 0);
  const upcomingValue = upcoming.reduce((sum, booking) => sum + booking.amount, 0);

  return (
    <div className="space-y-5">
      <Panel>
        <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-4">
          <Kpi label="Completed value" value={inr(completedValue)} note="Booking estimate, not a payout" />
          <Kpi label="Upcoming value" value={inr(upcomingValue)} />
          <Kpi label="Completed shoots" value={completed.length} />
          <Kpi label="Average rating" value={studio.reviewsCount ? studio.rating.toFixed(1) : "—"} note={studio.reviewsCount ? `${studio.reviewsCount} reviews` : "New studio"} />
        </div>
      </Panel>
      <Panel>
        <h2 className="font-display text-[20px]">Customer feedback</h2>
        {studio.reviews.length === 0 ? (
          <p className="mt-2 text-[12px] text-ink-2">Reviews appear after completed shoots.</p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {studio.reviews.map((review) => (
              <li key={`${review.name}-${review.date}`} className="rounded-[10px] border border-line p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-ink">{review.name}</p>
                  <span className="flex items-center gap-0.5 text-[11px] text-ink-2">
                    <Star className="h-3 w-3 fill-marigold text-marigold" /> {review.rating}
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-ink-2">“{review.text}”</p>
                <p className="mt-1 text-[10px] text-ink-3">{review.date}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <p className="text-[11px] leading-relaxed text-ink-3">
        Values are estimates from confirmed bookings. Oviyam does not process payouts in this pilot.
      </p>
    </div>
  );
}

/* ── Photo handover ──────────────────────────────────────────────────── */
function Handover({ bookings }: { bookings: BookingDto[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [target, setTarget] = useState<BookingDto | null>(null);
  const [driveUrl, setDriveUrl] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const completed = bookings.filter((booking) => booking.status === "shoot_completed");

  const share = useMutation({
    mutationFn: () =>
      post(`/bookings/${target!.id}/handover`, {
        driveUrl: driveUrl.trim(),
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      setTarget(null);
      setDriveUrl("");
      setNote("");
      toast.push({ title: "Gallery shared", body: "Oviyam can now check the Google Drive link." });
    },
    onError: (mutationError: unknown) =>
      setError(mutationError instanceof Error ? mutationError.message : "Could not share the link"),
  });

  function openDialog(booking: BookingDto) {
    setTarget(booking);
    setDriveUrl(booking.handover?.driveUrl ?? "");
    setNote(booking.handover?.note ?? "");
    setError(null);
  }

  return (
    <div className="space-y-5">
      <Panel>
        <h2 className="font-display text-[20px]">Photos after the shoot</h2>
        <p className="mt-0.5 max-w-[72ch] text-[12px] leading-relaxed text-ink-2">
          When your work with the customer is finished, give Oviyam the finished gallery as a Google Drive
          link. Set the folder to “anyone with the link can view” so the team can check it. Oviyam does not
          copy or publish your files.
        </p>
        <p className="mt-3 flex items-start gap-1.5 rounded-[10px] bg-sage/60 px-3 py-2 text-[11px] leading-relaxed text-ink-2">
          <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          Only your studio and Oviyam administrators see the link. Each handover is recorded on the booking.
        </p>
      </Panel>

      {completed.length === 0 ? (
        <EmptyState
          icon={<FolderUp className="h-5 w-5" />}
          title="No completed shoots yet"
          body="Mark a shoot complete in Requests & shoots. The handover opens here after that."
        />
      ) : (
        <Panel>
          <h2 className="font-display text-[20px]">Completed shoots</h2>
          <ul className="mt-3 space-y-3">
            {completed.map((booking) => (
              <li key={booking.id} className="rounded-[12px] border border-line bg-paper/45 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
                      {booking.code} <StatusPill status={booking.status} />
                    </p>
                    <p className="mt-1 text-[13px] font-semibold text-ink">
                      {booking.customer.name} · {booking.occasion}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-2">{dateLabel(booking.eventDate)}</p>
                  </div>
                  {booking.handover?.confirmedAt ? (
                    <span className="rounded-full bg-leaf-soft px-2.5 py-1 text-[11px] font-semibold text-leaf">
                      Checked by Oviyam
                    </span>
                  ) : booking.handover ? (
                    <span className="rounded-full bg-marigold-soft px-2.5 py-1 text-[11px] font-semibold text-marigold-deep">
                      Waiting for Oviyam
                    </span>
                  ) : (
                    <span className="rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-semibold text-ink-2">
                      Not shared yet
                    </span>
                  )}
                </div>

                {booking.handover ? (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
                    <a
                      href={booking.handover.driveUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-marigold-deep hover:underline"
                    >
                      Open the shared folder <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                    <span className="text-[11px] text-ink-3">
                      Shared {dateLabel(booking.handover.sharedAt)}
                      {booking.handover.confirmedBy ? ` · checked by ${booking.handover.confirmedBy}` : ""}
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => openDialog(booking)}>
                      Replace link
                    </Button>
                  </div>
                ) : (
                  <div className="mt-3 border-t border-line pt-3">
                    <Button size="sm" onClick={() => openDialog(booking)}>
                      <FolderUp className="h-3.5 w-3.5" /> Share Google Drive link
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Dialog
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Share the client gallery"
        description={
          target
            ? `${target.code} · ${target.customer.name}. Paste the Google Drive folder link.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button
              loading={share.isPending}
              disabled={!driveUrl.trim().startsWith("https://")}
              onClick={() => {
                setError(null);
                share.mutate();
              }}
            >
              Share with Oviyam
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field
            label="Google Drive link"
            htmlFor="drive-url"
            hint="Use the folder share link that starts with https://drive.google.com/"
          >
            <Input
              id="drive-url"
              type="url"
              value={driveUrl}
              onChange={(event) => setDriveUrl(event.target.value)}
              placeholder="https://drive.google.com/drive/folders/…"
            />
          </Field>
          <Field label="Note for Oviyam" htmlFor="drive-note" hint="Optional. Number of photographs, selects, anything to check.">
            <Textarea
              id="drive-note"
              className="min-h-[90px]"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="240 edited photographs plus the raw selects."
            />
          </Field>
          {error && (
            <p className="rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] font-medium text-temple" role="alert">
              {error}
            </p>
          )}
        </div>
      </Dialog>
    </div>
  );
}

/* ── Admin desk (secure messages) ─────────────────────────────────────── */
function Desk({ studio }: { studio: PhotographerDetail }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [body, setBody] = useState("");

  const threads = useQuery({
    queryKey: ["threads"],
    queryFn: () => get<PhotographerThreadDto[]>("/threads"),
    refetchInterval: 60_000,
  });
  const thread = threads.data?.[0];

  const send = useMutation({
    mutationFn: () => post(`/threads/${studio.id}/messages`, { body: body.trim() }),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["threads"] });
      toast.push({ title: "Message sent", body: "An Oviyam administrator will read it here." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not send the message",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  return (
    <div className="mx-auto w-full max-w-[820px]">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
          <div>
            <h2 className="font-display text-[20px] leading-tight">Oviyam admin desk</h2>
            <p className="mt-0.5 text-[11px] text-ink-3">
              Ask about verification, a handover or an album. Replies arrive here.
            </p>
          </div>
          <StatusPill status={studio.status} />
        </div>

        <p className="mt-3 flex items-start gap-1.5 rounded-[10px] bg-sage/60 px-3 py-2 text-[11px] leading-relaxed text-ink-2">
          <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          Secure thread. Only your studio and Oviyam administrators can read it. Never send a password or
          card number here.
        </p>

        {threads.isLoading ? (
          <Skeleton className="mt-4 h-40 w-full rounded-[12px]" />
        ) : (
          <ul className="mt-4 max-h-[380px] space-y-3 overflow-y-auto pr-1">
            {(thread?.messages ?? []).length === 0 && (
              <li className="text-[12px] leading-relaxed text-ink-2">
                No messages yet. Write to the Oviyam team below — for example, to add a document to your
                verification.
              </li>
            )}
            {(thread?.messages ?? []).map((message) => (
              <li
                key={message.id}
                className={cn("flex", message.senderRole === "photographer" ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-[12px] px-3.5 py-2.5",
                    message.senderRole === "photographer"
                      ? "bg-primary text-on-primary"
                      : "border border-line bg-paper/70 text-ink",
                  )}
                >
                  <p className="text-[12px] leading-relaxed">{message.body}</p>
                  <p
                    className={cn(
                      "mt-1 text-[10px]",
                      message.senderRole === "photographer" ? "text-on-primary/70" : "text-ink-3",
                    )}
                  >
                    {message.senderName} · {dateLabel(message.at)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="studio-message" className="block text-[12px] font-medium text-ink-2">
            Message to Oviyam
          </label>
          <Textarea
            id="studio-message"
            className="mt-1.5 min-h-[90px]"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="I added the shop rent agreement to the Drive folder for verification."
          />
          <Button
            size="sm"
            className="mt-2"
            loading={send.isPending}
            disabled={body.trim().length < 2}
            onClick={() => send.mutate()}
          >
            <Send className="h-3.5 w-3.5" /> Send message
          </Button>
        </div>
      </Panel>
    </div>
  );
}
