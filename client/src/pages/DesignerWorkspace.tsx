import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DESIGN_CHECKLIST,
  DESIGN_STATUS_LABELS,
  REVISION_SOURCE_LABELS,
  type AlbumOrderDto,
  type DesignVersionDto,
} from "@oviyam/shared";
import { AlertCircle, ArrowUpRight, Check, ExternalLink, Flag, Palette, Send, Undo2 } from "lucide-react";
import { get, post } from "../lib/api";
import { dateTimeLabel, timeAgo } from "../lib/format";
import { cn } from "../lib/cn";
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  FilterChips,
  Input,
  Panel,
  Skeleton,
  Textarea,
  useToast,
} from "../components/ui";
import { DueBadge, StatusPill, UploadButton } from "../components/domain";

type Filter = "all" | "action" | "review" | "approved";

const latestDesign = (order: AlbumOrderDto): DesignVersionDto | null =>
  order.designs.at(-1) ?? null;

function withAdmin(order: AlbumOrderDto): boolean {
  return latestDesign(order)?.status === "sent";
}

function dueSoon(order: AlbumOrderDto): boolean {
  if (!order.dueAt) return false;
  const days = (new Date(order.dueAt).getTime() - Date.now()) / 86_400_000;
  return days <= 7 && !["approved", "printing"].includes(order.stage);
}

function designTone(status: DesignVersionDto["status"]) {
  return status === "returned"
    ? "bg-temple-soft text-temple"
    : status === "approved"
      ? "bg-leaf-soft text-leaf"
      : status === "forwarded"
        ? "bg-sage text-ink"
        : "bg-marigold-soft text-marigold-deep";
}

export function DesignerWorkspace() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("all");

  const [designOrder, setDesignOrder] = useState<AlbumOrderDto | null>(null);
  const [kind, setKind] = useState<"file" | "link">("link");
  const [url, setUrl] = useState("");
  const [media, setMedia] = useState<{ id: string; url: string } | null>(null);
  const [pages, setPages] = useState("");
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState<string[]>([]);

  const [flagOrder, setFlagOrder] = useState<AlbumOrderDto | null>(null);
  const [flagNote, setFlagNote] = useState("");

  const queue = useQuery({
    queryKey: ["designer", "queue"],
    queryFn: () => get<AlbumOrderDto[]>("/designer/queue"),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["designer", "queue"] });
    void queryClient.invalidateQueries({ queryKey: ["albums"] });
  };

  const send = useMutation({
    mutationFn: (order: AlbumOrderDto) =>
      post<AlbumOrderDto>(`/albums/${order.id}/design`, {
        kind,
        url: kind === "link" ? url.trim() : undefined,
        mediaId: kind === "file" ? media?.id : undefined,
        pages: Number(pages),
        note: note.trim() || undefined,
        checklist: checked,
      }),
    onSuccess: (order) => {
      refresh();
      closeDesign();
      toast.push({
        title: `Design v${latestDesign(order)?.version ?? 1} sent to admin`,
        body: "It waits for the admin before the customer sees it.",
      });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not send the design",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const flag = useMutation({
    mutationFn: (order: AlbumOrderDto) =>
      post<AlbumOrderDto>(`/albums/${order.id}/flag-missing`, { note: flagNote.trim() }),
    onSuccess: () => {
      refresh();
      setFlagOrder(null);
      setFlagNote("");
      toast.push({ title: "Missing photograph reported", body: "The studio and admin were told." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not report the photograph",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  function closeDesign() {
    setDesignOrder(null);
    setKind("link");
    setUrl("");
    setMedia(null);
    setPages("");
    setNote("");
    setChecked([]);
  }

  function openDesign(order: AlbumOrderDto) {
    setDesignOrder(order);
    setPages(String(order.pages || ""));
    setChecked([]);
  }

  if (queue.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1000px] space-y-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-56 w-full rounded-[14px]" />
      </div>
    );
  }

  const orders = queue.data ?? [];
  // Returned work or a customer revision comes first; a fresh assignment has no version yet.
  const returned = orders.filter(
    (order) => order.stage === "revision" || latestDesign(order)?.status === "returned",
  );
  const fresh = orders.filter(
    (order) => order.stage === "design_assigned" && order.designs.length === 0,
  );
  const inReview = orders.filter(withAdmin);
  const approved = orders.filter((order) => ["approved", "printing", "quality_check", "shipping", "delivered"].includes(order.stage));

  const filters = [
    { key: "all", label: "All", count: orders.length },
    { key: "action", label: "Needs my action", count: fresh.length + returned.length },
    { key: "review", label: "With admin", count: inReview.length },
    { key: "approved", label: "Approved", count: approved.length },
  ] as const;

  const visible =
    filter === "all"
      ? orders
      : filter === "action"
        ? [...returned, ...fresh]
        : filter === "review"
          ? inReview
          : approved;

  const linkReady = kind === "link" ? /^https:\/\/.+/i.test(url.trim()) : Boolean(media);
  const canSend = linkReady && Number(pages) >= 1 && checked.length === DESIGN_CHECKLIST.length;

  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <h1 className="text-[32px] leading-tight sm:text-[38px]">Design queue</h1>
      <p className="mt-1.5 max-w-2xl text-[13px] text-ink-2">
        Albums assigned to you. Every design goes to the admin first, who forwards it to the
        customer or returns it with a note.
      </p>

      {orders.length > 0 && (
        <div className="mt-5 rounded-[14px] border border-marigold/45 bg-marigold-soft/50 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
            Needs my action
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {[
              {
                key: "fresh" as const,
                count: fresh.length,
                label: "New orders",
                copy: "Read the brief and build the first design.",
              },
              {
                key: "returned" as const,
                count: returned.length,
                label: "Returned designs",
                copy: "Admin or the customer asked for a change.",
              },
              {
                key: "due" as const,
                count: orders.filter(dueSoon).length,
                label: "Due in 7 days",
                copy: "Send these designs first.",
              },
            ].map((item) => (
              <div
                key={item.key}
                className="rounded-[10px] border border-line bg-surface px-3 py-2.5"
              >
                <p className="flex items-baseline gap-2">
                  <span className="font-display text-[22px] leading-none text-ink tabular-nums">
                    {item.count}
                  </span>
                  <span className="text-[12px] font-semibold text-ink">{item.label}</span>
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-2">{item.copy}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Palette className="h-5 w-5" />}
            title="No albums assigned yet"
            body="When the admin assigns an Oviyam album to you, its brief, photo set and design history appear here."
          />
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <FilterChips label="Filter the queue" items={filters} value={filter} onChange={setFilter} />

          {visible.length === 0 ? (
            <Panel className="text-[13px] text-ink-2">
              Nothing in this view right now. Switch back to All to see every assigned album.
            </Panel>
          ) : null}

          {visible.map((order) => {
            const design = latestDesign(order);
            const advancePending =
              ["approved", "printing", "quality_check"].includes(order.stage) && !order.advancePaidAt;
            return (
              <Panel key={order.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
                      {order.code} <StatusPill status={order.stage} />
                      <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[10px] text-ink-2">
                        {order.packageName} · {order.pages} pages
                      </span>
                      <DueBadge at={order.dueAt} />
                      {advancePending && (
                        <span className="rounded-full bg-marigold-soft px-2 py-0.5 text-[10px] font-semibold text-marigold-deep">
                          Advance pending
                        </span>
                      )}
                    </p>
                    <h2 className="mt-1.5 font-display text-[21px] leading-snug">
                      {[order.customer.name, order.photographer.business].filter(Boolean).join(" · ")}
                    </h2>
                    <p className="mt-1 text-[11px] text-ink-2">
                      {order.photosSelected} photographs · {design ? `design v${design.version} ${DESIGN_STATUS_LABELS[design.status].toLowerCase()}` : "no design sent yet"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={withAdmin(order) || !["design_assigned", "revision"].includes(order.stage)}
                      onClick={() => openDesign(order)}
                    >
                      <Send className="h-3.5 w-3.5" /> Send design to admin
                    </Button>
                    <a
                      href={`/albums/${order.id}`}
                      className="inline-flex h-8 items-center gap-1 px-2 text-[12px] font-medium text-ink-2 hover:text-ink"
                    >
                      Open <ArrowUpRight className="h-3 w-3" aria-hidden />
                    </a>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
                  <div className="space-y-3">
                    <div className="rounded-[10px] border border-line bg-paper/60 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-ink">Photo set</p>
                          <p className="mt-0.5 text-[12px] text-ink-2">
                            {order.photosSelected} photographs selected for a {order.pages}-page album
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setFlagOrder(order);
                            setFlagNote("");
                          }}
                        >
                          <Flag className="h-3.5 w-3.5" /> Flag missing
                        </Button>
                      </div>
                      {order.missingFlags.length > 0 && (
                        <ul className="mt-2 space-y-1 border-t border-line pt-2 text-[11px] text-ink-2">
                          {order.missingFlags.slice(-2).map((entry) => (
                            <li key={`${entry.at}-${entry.note}`}>
                              <span className="font-semibold text-ink">Reported:</span> {entry.note}
                              <span className="text-ink-3"> · {timeAgo(entry.at)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-ink">Customer notes</p>
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-2">
                        {order.customerNote || "The customer left no notes for this album."}
                      </p>
                    </div>

                    {order.revisionNotes.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold text-ink">Revision notes</p>
                        <ul className="mt-1.5 space-y-2">
                          {order.revisionNotes.slice(-3).reverse().map((entry) => (
                            <li key={`${entry.at}-${entry.note}`} className="border-l-2 border-marigold pl-2.5">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-ink-3">
                                {REVISION_SOURCE_LABELS[entry.source]} · {entry.by}
                              </p>
                              <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">{entry.note}</p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <p className="text-[11px] font-semibold text-ink">Design versions</p>
                      {order.designs.length === 0 ? (
                        <p className="mt-1 text-[12px] text-ink-2">
                          No version sent yet. The admin is waiting for v1.
                        </p>
                      ) : (
                        <ol className="mt-1.5 space-y-2">
                          {[...order.designs].reverse().map((entry) => (
                            <li key={entry.version} className="rounded-[10px] border border-line p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="flex items-center gap-2 text-[12px] font-semibold text-ink">
                                  v{entry.version}
                                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", designTone(entry.status))}>
                                    {DESIGN_STATUS_LABELS[entry.status]}
                                  </span>
                                </p>
                                <a
                                  href={entry.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-2 hover:text-ink"
                                >
                                  {entry.kind === "link" ? "Open link" : "Open file"}
                                  <ExternalLink className="h-3 w-3" aria-hidden />
                                </a>
                              </div>
                              <p className="mt-1 text-[11px] text-ink-3">
                                {entry.pages} pages · sent {timeAgo(entry.sentAt)}
                                {entry.reviewedAt ? ` · reviewed ${timeAgo(entry.reviewedAt)}` : ""}
                              </p>
                              {entry.note && <p className="mt-1 text-[11px] leading-relaxed text-ink-2">{entry.note}</p>}
                              {entry.reviewNote && entry.status === "returned" && (
                                <p className="mt-1 flex gap-1.5 rounded-[8px] bg-temple-soft px-2 py-1 text-[11px] leading-relaxed text-temple">
                                  <Undo2 className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                                  {entry.reviewNote}
                                </p>
                              )}
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-ink">Timeline</p>
                      <ul className="mt-1.5 space-y-1 text-[11px] text-ink-2">
                        {order.stageHistory.slice(-3).reverse().map((entry) => (
                          <li key={`${entry.stage}-${entry.at}`} className="flex flex-wrap gap-1.5">
                            <span className="font-medium text-ink">
                              {entry.stage.replace(/_/g, " ")}
                            </span>
                            <span className="text-ink-3">{dateTimeLabel(entry.at)}</span>
                            {entry.note && <span className="w-full text-ink-2">{entry.note}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Panel className="mt-5">
        <h2 className="font-display text-[20px]">Before you send</h2>
        <ol className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-ink-2">
          {DESIGN_CHECKLIST.map((line, index) => (
            <li key={line} className="flex gap-2">
              <span className="text-[10px] font-semibold text-marigold-deep">0{index + 1}</span>
              {line}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
          Printing starts only after the customer approves the design and pays the advance.
        </p>
      </Panel>

      <Dialog
        open={Boolean(designOrder)}
        onOpenChange={(open) => !open && closeDesign()}
        title="Send design to admin"
        description={
          designOrder
            ? `${designOrder.code} · ${designOrder.customer.name} · v${(latestDesign(designOrder)?.version ?? 0) + 1}`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={closeDesign}>Cancel</Button>
            <Button
              loading={send.isPending}
              disabled={!canSend}
              onClick={() => designOrder && send.mutate(designOrder)}
            >
              <Send className="h-3.5 w-3.5" /> Send to admin
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div role="group" aria-label="Design source" className="flex gap-1.5">
            {([
              { key: "link", label: "Share a link" },
              { key: "file", label: "Upload a file" },
            ] as const).map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={kind === option.key}
                onClick={() => setKind(option.key)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors",
                  kind === option.key
                    ? "border-primary bg-primary text-on-primary"
                    : "border-line bg-surface text-ink-2 hover:border-ink-3 hover:text-ink",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {kind === "link" ? (
            <Field
              label="Design link"
              htmlFor="design-link"
              requirement="required"
              hint="A link the admin can open, for example a Google Drive folder."
            >
              <Input
                id="design-link"
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://drive.google.com/..."
              />
            </Field>
          ) : (
            <div>
              <p className="text-[12px] font-medium text-ink-2">
                Design file
                <span className="ml-1.5 inline-block rounded-full bg-marigold-soft px-1.5 py-px align-middle text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-2">
                  Required
                </span>
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <UploadButton
                  kind="proof"
                  label={media ? "Replace file" : "Choose a file"}
                  onUploaded={(uploaded) => setMedia(uploaded)}
                />
                {media && (
                  <span className="flex items-center gap-1 text-[11px] text-leaf">
                    <Check className="h-3 w-3" aria-hidden /> File ready
                  </span>
                )}
              </div>
            </div>
          )}

          <Field label="Pages designed" htmlFor="design-pages" requirement="required">
            <Input
              id="design-pages"
              type="number"
              min={1}
              max={120}
              value={pages}
              onChange={(event) => setPages(event.target.value)}
            />
          </Field>

          <Field label="Note for the admin" htmlFor="design-note" requirement="optional">
            <Textarea
              id="design-note"
              className="min-h-[80px]"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Spread 4 uses the temple sequence; the last page is a full bleed."
            />
          </Field>

          <div>
            <p className="text-[12px] font-medium text-ink-2">
              Pre-send checklist
              <span className="ml-1.5 inline-block rounded-full bg-marigold-soft px-1.5 py-px align-middle text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-2">
                Required
              </span>
            </p>
            <div className="mt-1.5 space-y-1.5">
              {DESIGN_CHECKLIST.map((line) => (
                <label key={line} className="flex items-start gap-2 text-[12px] leading-relaxed text-ink-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-3.5 w-3.5 rounded border-line-strong"
                    checked={checked.includes(line)}
                    onChange={(event) =>
                      setChecked((current) =>
                        event.target.checked ? [...current, line] : current.filter((item) => item !== line),
                      )
                    }
                  />
                  {line}
                </label>
              ))}
            </div>
          </div>

          <p className="flex gap-1.5 rounded-[10px] bg-paper-deep px-3 py-2 text-[11px] leading-relaxed text-ink-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden />
            The customer sees this only after the admin forwards it.
          </p>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(flagOrder)}
        onOpenChange={(open) => !open && setFlagOrder(null)}
        title="Report a missing photograph"
        description={
          flagOrder
            ? `${flagOrder.code} · the studio and admin are told which photograph is missing.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setFlagOrder(null)}>Cancel</Button>
            <Button
              loading={flag.isPending}
              disabled={flagNote.trim().length < 4}
              onClick={() => flagOrder && flag.mutate(flagOrder)}
            >
              Report it
            </Button>
          </>
        }
      >
        <Field
          label="Which photograph is missing?"
          htmlFor="missing-note"
          requirement="required"
          hint="Name the moment or the page, for example “page 6, the grandmother portrait”."
        >
          <Textarea
            id="missing-note"
            value={flagNote}
            onChange={(event) => setFlagNote(event.target.value)}
            placeholder="Page 6 — the grandmother portrait is not in the Drive folder."
          />
        </Field>
      </Dialog>
    </div>
  );
}
