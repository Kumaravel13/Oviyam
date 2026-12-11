import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ALBUM_STAGE_LABELS,
  ALBUM_STAGE_NOTES,
  stageProgress,
  type AlbumProvider,
  type AlbumStage,
  type BookingStatus,
  type PhotographerSummary,
  type MediaDto,
} from "@oviyam/shared";
import {
  ArrowUpRight,
  Bell,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  Star,
} from "lucide-react";
import { cn } from "../lib/cn";
import { localizedStatus, useI18n } from "../lib/i18n";
import { get, patch, uploadImage } from "../lib/api";
import { dateTimeLabel, dueBadge, inr, timeAgo } from "../lib/format";
import { Dialog, Pill, Button } from "./ui";

/* ── Status language ─────────────────────────────────────────────────── */
export function DueBadge({ at }: { at?: string | null }) {
  const due = dueBadge(at);
  if (!due) return null;
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
        due.tone === "danger" && "bg-temple-soft text-temple",
        due.tone === "soon" && "bg-marigold-soft text-marigold-deep",
        due.tone === "calm" && "bg-paper-deep text-ink-2",
      )}
    >
      {due.text}
    </span>
  );
}

type Tone = "neutral" | "gold" | "green" | "red" | "sage" | "outline";

const statusTones: Record<string, Tone> = {
  requested: "neutral",
  accepted: "gold",
  scheduled: "sage",
  shoot_completed: "green",
  declined: "red",
  cancelled: "red",
  collecting: "neutral",
  design_assigned: "sage",
  designing: "gold",
  proof_ready: "gold",
  design_ready: "gold",
  revision: "red",
  approved: "green",
  approved_for_printing: "green",
  printing: "sage",
  print_received: "sage",
  quality_check: "sage",
  shipping: "gold",
  delivered: "green",
  final_output: "green",
  receipt_confirmed: "green",
  verified: "green",
  pending: "gold",
  rejected: "red",
  published: "green",
  sent: "green",
  failed: "red",
};

const statusText: Record<string, string> = {
  shoot_completed: "Shoot complete",
  design_assigned: "Designer assigned",
  proof_ready: "Proof ready",
  design_ready: "Design ready",
  approved_for_printing: "Approved to print",
  quality_check: "Quality check",
  receipt_confirmed: "Receipt confirmed",
  final_output: "Final output",
  print_received: "Print received",
};

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const { language } = useI18n();
  return (
    <Pill tone={statusTones[status] ?? "neutral"} className={className}>
      {localizedStatus(status, language) ??
        statusText[status] ??
        ALBUM_STAGE_LABELS[status as AlbumStage] ??
        status.replace(/_/g, " ")}
    </Pill>
  );
}

const bookingOrder: BookingStatus[] = ["requested", "accepted", "scheduled", "shoot_completed"];

export function BookingSteps({ status }: { status: BookingStatus }) {
  const { language } = useI18n();
  if (status === "declined" || status === "cancelled") {
    return (
      <div className="flex items-center gap-2 rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] font-medium text-temple">
        {status === "declined" ? "The studio could not take this date." : "This booking was cancelled."}
      </div>
    );
  }
  const current = bookingOrder.indexOf(status);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] font-medium">
      {bookingOrder.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full border text-[9px]",
                done && "border-leaf bg-leaf text-paper",
                active && "border-marigold bg-marigold text-on-primary",
                !done && !active && "border-line-strong text-ink-3",
              )}
            >
              {done ? <Check className="h-2.5 w-2.5" /> : index + 1}
            </span>
            <span className={cn(done ? "text-ink-2" : active ? "text-ink" : "text-ink-3")}>
              {localizedStatus(step, language) ??
                (step === "shoot_completed" ? "Shoot complete" : step.replace(/_/g, " "))}
            </span>
            {index < bookingOrder.length - 1 && <span className="text-line-strong">—</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function StageTracker({
  provider,
  stage,
  history,
}: {
  provider: AlbumProvider;
  stage: AlbumStage;
  history?: { stage: AlbumStage; at: string }[];
}) {
  const { language } = useI18n();
  const steps = stageProgress(provider, stage);
  const times = new Map((history ?? []).map((entry) => [entry.stage, entry.at]));
  return (
    <ol className="relative space-y-0">
      {steps.map((step, index) => {
        const at = times.get(step.key);
        const last = index === steps.length - 1;
        return (
          <li key={step.key} className="relative flex gap-3 pb-4 last:pb-0">
            {!last && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-[7px] top-4 h-full w-px transition-colors duration-300",
                  step.done ? "bg-leaf/40" : "bg-line",
                )}
              />
            )}
            <span
              className={cn(
                "relative z-10 mt-0.5 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                step.done && "border-leaf bg-leaf text-paper",
                step.current && "border-marigold bg-marigold-soft",
                !step.done && !step.current && "border-line-strong bg-surface",
              )}
            >
              {step.done && <Check className="h-2.5 w-2.5" />}
              {step.current && <span className="h-1.5 w-1.5 rounded-full bg-marigold-deep" />}
            </span>
            <div className="-mt-0.5">
              <p
                className={cn(
                  "text-[13px] font-semibold",
                  step.current ? "text-ink" : step.done ? "text-ink-2" : "text-ink-3",
                )}
              >
                {localizedStatus(step.key, language) ?? step.label}
              </p>
              {step.current && (
                <p className="mt-0.5 max-w-md text-[12px] leading-relaxed text-ink-2">
                  {ALBUM_STAGE_NOTES[step.key] ?? "In progress."}
                </p>
              )}
              {at && <p className="mt-0.5 text-[11px] text-ink-3">{dateTimeLabel(at)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ── Photographs ─────────────────────────────────────────────────────── */
export function PhotoFrame({
  src,
  alt,
  ratio = "3/4",
  className,
  label,
}: {
  src?: string | null;
  alt: string;
  ratio?: "3/4" | "4/5" | "1/1" | "16/10" | "3/2";
  className?: string;
  label?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const ratioClass = {
    "3/4": "aspect-[3/4]",
    "4/5": "aspect-[4/5]",
    "1/1": "aspect-square",
    "16/10": "aspect-[16/10]",
    "3/2": "aspect-[3/2]",
  }[ratio];

  return (
    <div
      className={cn(
        "photo-zoom relative overflow-hidden rounded-[8px] bg-paper-deep",
        ratioClass,
        className,
      )}
    >
      {src && src !== failedSrc ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-end bg-[linear-gradient(150deg,var(--color-paper-deep)_0%,var(--color-line)_45%,var(--color-line-strong)_100%)] p-3">
          <span className="text-[10px] font-semibold tracking-[0.08em] text-ink-2/80">
            {label ?? "Oviyam"}
          </span>
        </div>
      )}
    </div>
  );
}

export function PhotographerCard({ photographer }: { photographer: PhotographerSummary }) {
  return (
    <article className="surface lift group flex h-full flex-col overflow-hidden">
      <Link to={`/photographers/${photographer.slug}`} className="flex h-full flex-col">
        <div className="relative">
          <PhotoFrame
            src={photographer.coverUrl}
            alt={`${photographer.business} portfolio`}
            ratio="4/5"
            label={photographer.business}
            className="rounded-none"
          />
          <span className="absolute left-3 top-3 rounded-full bg-surface/92 px-2.5 py-1 text-[10px] font-semibold text-ink shadow-sm backdrop-blur">
            {photographer.city}
          </span>
        </div>
        <div className="flex flex-1 flex-col border-t border-line p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-display text-[19px] leading-snug text-ink">
                {photographer.business}
              </h3>
              <p className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-2">
                <MapPin className="h-3 w-3" aria-hidden />
                {photographer.areas.slice(0, 2).join(" · ")}
              </p>
            </div>
            {photographer.reviewsCount > 0 ? (
              <span className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-ink">
                <Star className="h-3 w-3 fill-marigold text-marigold" aria-hidden />
                {photographer.rating.toFixed(1)}
                <span className="font-normal text-ink-3">({photographer.reviewsCount})</span>
              </span>
            ) : (
              <Pill>New</Pill>
            )}
          </div>
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-[12px]">
            <span className="min-w-0 truncate text-ink-2">{photographer.categories.slice(0, 2).join(" · ")}</span>
            <span className="shrink-0 font-semibold text-ink">
              from {inr(photographer.startingPrice)}
              <ArrowUpRight className="ml-1 inline h-3 w-3 text-ink-3 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

/* ── KPI ─────────────────────────────────────────────────────────────── */
export function Kpi({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: string;
}) {
  return (
    <div className="border-l border-line pl-4 first:border-l-0 first:pl-0">
      <p className="text-[11px] font-medium text-ink-3">{label}</p>
      <p className="mt-1.5 font-display text-[26px] leading-none text-ink tabular-nums">{value}</p>
      {note && <p className="mt-1.5 text-[11px] text-ink-2">{note}</p>}
    </div>
  );
}

/* ── Uploads ─────────────────────────────────────────────────────────── */
export function UploadButton({
  kind,
  label = "Upload image",
  onUploaded,
  accept = "image/*",
}: {
  kind: "portfolio" | "proof" | "delivery" | "avatar";
  label?: string;
  onUploaded: (media: { id: string; url: string }) => void;
  accept?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      const media = await uploadImage(file, kind);
      onUploaded({ id: media.id, url: media.url });
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => input.current?.click()}
        loading={busy}
      >
        {busy ? "Uploading" : <><ImagePlus className="h-3.5 w-3.5" /> {label}</>}
      </Button>
      {error && <p className="mt-1 text-[12px] text-temple">{error}</p>}
    </div>
  );
}

/* ── Proofs ──────────────────────────────────────────────────────────── */
export function ProofGallery({ proofs, code }: { proofs: MediaDto[]; code: string }) {
  const [active, setActive] = useState<MediaDto | null>(null);
  if (!proofs.length) return null;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {proofs.map((proof) => (
          <button
            key={proof.id}
            type="button"
            onClick={() => setActive(proof)}
            className="group overflow-hidden rounded-[8px] border border-line text-left"
          >
            <PhotoFrame
              src={proof.url}
              alt={proof.alt ?? `Proof for ${code}`}
              ratio="3/2"
              label="Proof"
              className="rounded-none"
            />
          </button>
        ))}
      </div>
      <Dialog
        open={Boolean(active)}
        onOpenChange={(open) => !open && setActive(null)}
        title={`${code} proof`}
        description="Review the spread, then approve or request changes from the order page."
        wide
      >
        {active && (
          <img
            src={active.url}
            alt={active.alt ?? "Album proof"}
            className="w-full rounded-[10px] border border-line"
          />
        )}
      </Dialog>
    </>
  );
}

/* ── Notifications ───────────────────────────────────────────────────── */
interface NotificationItem {
  id: string;
  title: string;
  body: string;
  link?: string;
  readAt?: string | null;
  createdAt: string;
}

export function NotificationBell() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => get<NotificationItem[]>("/notifications"),
    refetchInterval: 60_000,
  });

  const markAll = useMutation({
    mutationFn: () => patch("/notifications/read-all"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const items = data ?? [];
  const unread = items.filter((item) => !item.readAt).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`${t("nav.notifications")}${unread ? ` (${unread})` : ""}`}
        aria-expanded={open}
        className="relative rounded-full p-2 text-ink-2 transition-colors hover:bg-paper-deep hover:text-ink"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-marigold px-1 text-[9px] font-bold text-on-primary">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label={t("notifications.close")}
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-40 mt-2 w-[min(360px,calc(100vw-2rem))] animate-menu overflow-hidden rounded-[16px] border border-line bg-surface shadow-lift">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-[13px] font-semibold">{t("nav.notifications")}</p>
              {unread > 0 && (
                <button
                  className="text-[12px] font-medium text-marigold-deep hover:underline"
                  onClick={() => markAll.mutate()}
                >
                  {t("notifications.markAll")}
                </button>
              )}
            </div>
            <div className="max-h-[360px] overflow-y-auto">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-4 w-4 animate-spin text-ink-3" />
                </div>
              ) : items.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-ink-2">
                  Nothing new. Updates about bookings and albums land here.
                </p>
              ) : (
                items.map((item) => (
                  <Link
                    key={item.id}
                    to={item.link ?? "/"}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "block border-b border-line px-4 py-3 transition-colors last:border-0 hover:bg-paper",
                      !item.readAt && "bg-marigold-soft/35",
                    )}
                  >
                    <p className="text-[13px] font-semibold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">{item.body}</p>
                    <p className="mt-1 text-[10px] text-ink-3">{timeAgo(item.createdAt)}</p>
                  </Link>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
