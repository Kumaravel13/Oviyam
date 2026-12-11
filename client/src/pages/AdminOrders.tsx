import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DESIGN_STATUS_LABELS, type AlbumOrderDto, type BookingDto } from "@oviyam/shared";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import { get, post } from "../lib/api";
import { dateLabel, dateTimeLabel, inr, timeAgo } from "../lib/format";
import { cn } from "../lib/cn";
import {
  Button,
  Dialog,
  Field,
  Input,
  Panel,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from "../components/ui";
import { StatusPill } from "../components/domain";

interface Partners {
  designersLoad: { id: string; name: string; email: string; activeLoad: number }[];
  printers: { id: string; name: string; city: string; onTime: number; turnaround: string; completed: number }[];
}

const tabs = [
  { key: "albums", label: "Album orders" },
  { key: "bookings", label: "Bookings" },
  { key: "partners", label: "Partners" },
  { key: "reviews", label: "Design reviews" },
];

export function AdminOrders() {
  const [params, setParams] = useSearchParams();
  const tab = tabs.some((item) => item.key === params.get("tab")) ? params.get("tab")! : "albums";
  const queryClient = useQueryClient();
  const toast = useToast();
  const [assigning, setAssigning] = useState<AlbumOrderDto | null>(null);
  const [designerId, setDesignerId] = useState("");
  const [printerId, setPrinterId] = useState("pr1");
  const [reviewing, setReviewing] = useState<{
    order: AlbumOrderDto;
    version: number;
    decision: "forward" | "return";
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [doorOrder, setDoorOrder] = useState<AlbumOrderDto | null>(null);
  const [door, setDoor] = useState({
    address: "",
    landmark: "",
    area: "",
    window: "",
    instructions: "",
    phone: "",
  });

  const albums = useQuery({ queryKey: ["albums"], queryFn: () => get<AlbumOrderDto[]>("/albums") });
  const bookings = useQuery({ queryKey: ["bookings"], queryFn: () => get<BookingDto[]>("/bookings") });
  const partners = useQuery({ queryKey: ["partners"], queryFn: () => get<Partners>("/admin/partners") });

  const assign = useMutation({
    mutationFn: () =>
      assigning
        ? post(`/albums/${assigning.id}/assign`, { designerId: designerId || undefined, printerId: printerId || undefined })
        : Promise.resolve(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      setAssigning(null);
      toast.push({ title: "Assignment saved" });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not assign", body: error instanceof Error ? error.message : undefined }),
  });

  const review = useMutation({
    mutationFn: () =>
      reviewing
        ? post(`/albums/${reviewing.order.id}/design/review`, {
            version: reviewing.version,
            decision: reviewing.decision,
            note: reviewNote.trim() || undefined,
          })
        : Promise.resolve(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      toast.push({
        title: reviewing?.decision === "forward" ? "Design forwarded to the customer" : "Design returned to the designer",
      });
      setReviewing(null);
      setReviewNote("");
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not review the design",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const markAdvance = useMutation({
    mutationFn: (order: AlbumOrderDto) => post(`/albums/${order.id}/advance-paid`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      toast.push({ title: "Advance recorded", body: "The designer can send this album to print." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not record the advance",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const saveDoor = useMutation({
    mutationFn: () =>
      doorOrder
        ? post(`/albums/${doorOrder.id}/delivery-brief`, {
            address: door.address.trim(),
            landmark: door.landmark.trim() || undefined,
            area: door.area.trim() || undefined,
            window: door.window.trim() || undefined,
            instructions: door.instructions.trim() || undefined,
            phone: door.phone.trim() || undefined,
          })
        : Promise.resolve(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["albums"] });
      void queryClient.invalidateQueries({ queryKey: ["delivery"] });
      toast.push({ title: "Door details saved", body: "The delivery partner sees them now." });
      setDoorOrder(null);
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not save the door details",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const reviewOrders = [...(albums.data ?? [])]
    .filter((order) => order.designs.length > 0)
    .sort((a, b) => {
      const pending = (order: AlbumOrderDto) =>
        order.designs.at(-1)?.status === "sent" ? 0 : 1;
      const byPending = pending(a) - pending(b);
      return byPending !== 0 ? byPending : b.createdAt.localeCompare(a.createdAt);
    });

  const loading = albums.isLoading || bookings.isLoading;

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight sm:text-[38px]">Orders &amp; bookings</h1>
          <p className="mt-1.5 text-[13px] text-ink-2">
            The Oviyam-managed album pipeline, every booking, and how the partners are performing.
          </p>
        </div>
        <p className="text-[11px] text-ink-3">
          {albums.data?.length ?? 0} album orders · {bookings.data?.length ?? 0} bookings
        </p>
      </div>

      <div className="mt-5 flex gap-1 border-b border-line">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setParams(item.key === "albums" ? {} : { tab: item.key }, { replace: true })}
            className={cn(
              "border-b-2 px-3 py-2 text-[12px] font-semibold transition-colors",
              tab === item.key ? "border-marigold text-ink" : "border-transparent text-ink-3 hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-40 w-full rounded-[14px]" />
          <Skeleton className="h-40 w-full rounded-[14px]" />
        </div>
      ) : tab === "albums" ? (
        <Panel className="mt-6 p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead className="bg-paper/70">
                <tr>
                  <th className="table-head px-5 py-3">Order</th>
                  <th className="table-head px-3 py-3">Customer / studio</th>
                  <th className="table-head px-3 py-3">Package</th>
                  <th className="table-head px-3 py-3">Stage</th>
                  <th className="table-head px-3 py-3">Partners</th>
                  <th className="table-head px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(albums.data ?? []).map((order) => (
                  <tr key={order.id}>
                    <td className="table-cell px-5">
                      <p className="font-mono text-[12px] font-semibold text-ink">{order.code}</p>
                      <p className="mt-0.5 text-[10px] text-ink-3">{order.provider === "oviyam" ? "Oviyam" : "Studio"}</p>
                    </td>
                    <td className="table-cell px-3">
                      <p className="text-[12px] font-medium text-ink">{order.customer.name}</p>
                      <p className="mt-0.5 text-[11px] text-ink-3">{order.photographer.business}</p>
                    </td>
                    <td className="table-cell px-3">
                      <p className="text-[12px] text-ink">{order.packageName}</p>
                      <p className="mt-0.5 text-[11px] text-ink-3">{order.packagePrice ? inr(order.packagePrice) : "Studio settled"}</p>
                    </td>
                    <td className="table-cell px-3"><StatusPill status={order.stage} /></td>
                    <td className="table-cell px-3">
                      <p className="text-[11px] text-ink-2">{order.designer?.name ?? "No designer"}</p>
                      <p className="mt-0.5 text-[11px] text-ink-3">{order.printer?.name ?? "No printer"}</p>
                    </td>
                    <td className="table-cell px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setAssigning(order);
                            setDesignerId(order.designer?.id ?? "");
                            setPrinterId(order.printer?.id ?? "pr1");
                          }}
                        >
                          Assign
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setDoorOrder(order);
                            setDoor({
                              address: order.deliveryBrief?.address ?? "",
                              landmark: order.deliveryBrief?.landmark ?? "",
                              area: order.deliveryBrief?.area ?? "",
                              window: order.deliveryBrief?.window ?? "",
                              instructions: order.deliveryBrief?.instructions ?? "",
                              phone: order.deliveryBrief?.phone ?? "",
                            });
                          }}
                        >
                          Door details
                        </Button>
                        <Link
                          to={`/albums/${order.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-ink-2 hover:bg-paper hover:text-ink"
                        >
                          Open <ArrowUpRight className="h-3 w-3" aria-hidden />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
                {(albums.data ?? []).length === 0 && (
                  <tr>
                    <td className="table-cell px-5 py-8 text-center text-[12px] text-ink-2" colSpan={6}>
                      No album orders yet. They are created when a customer chooses an album after a completed shoot.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : tab === "bookings" ? (
        <Panel className="mt-6 p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left">
              <thead className="bg-paper/70">
                <tr>
                  <th className="table-head px-5 py-3">Booking</th>
                  <th className="table-head px-3 py-3">Customer</th>
                  <th className="table-head px-3 py-3">Studio</th>
                  <th className="table-head px-3 py-3">Date</th>
                  <th className="table-head px-3 py-3">Value</th>
                  <th className="table-head px-3 py-3">Status</th>
                  <th className="table-head px-3 py-3">Album</th>
                </tr>
              </thead>
              <tbody>
                {(bookings.data ?? []).map((booking) => (
                  <tr key={booking.id}>
                    <td className="table-cell px-5 font-mono text-[11px] text-ink">{booking.code}</td>
                    <td className="table-cell px-3 text-[12px]">{booking.customer.name}</td>
                    <td className="table-cell px-3 text-[12px] text-ink-2">{booking.photographer.business}</td>
                    <td className="table-cell px-3 text-[12px] text-ink-2">{dateLabel(booking.eventDate)}</td>
                    <td className="table-cell px-3 text-[12px] tabular-nums">{inr(booking.amount)}</td>
                    <td className="table-cell px-3"><StatusPill status={booking.status} /></td>
                    <td className="table-cell px-3">
                      {booking.albumProvider ? (
                        <span className="text-[11px] text-ink-2">
                          {booking.albumProvider === "oviyam" ? "Oviyam" : "Studio"} · {booking.albumStage?.replace(/_/g, " ")}
                        </span>
                      ) : (
                        <span className="text-[11px] text-ink-3">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : tab === "partners" ? (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <Panel>
            <h2 className="font-display text-[20px]">Album designers</h2>
            <ul className="mt-3 divide-y divide-line">
              {(partners.data?.designersLoad ?? []).map((designer) => (
                <li key={designer.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-[12px] font-semibold text-ink">{designer.name}</p>
                    <p className="mt-0.5 text-[11px] text-ink-3">{designer.email}</p>
                  </div>
                  <span className="rounded-full bg-sage px-2.5 py-1 text-[11px] font-semibold text-ink">
                    {designer.activeLoad} active
                  </span>
                </li>
              ))}
              {(partners.data?.designersLoad ?? []).length === 0 && (
                <li className="py-3 text-[12px] text-ink-2">No designer accounts yet.</li>
              )}
            </ul>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
              Load counts orders that are not yet delivered or confirmed.
            </p>
          </Panel>

          <Panel>
            <h2 className="font-display text-[20px]">Print partners</h2>
            <ul className="mt-3 space-y-3">
              {(partners.data?.printers ?? []).map((printer) => (
                <li key={printer.id} className="rounded-[10px] border border-line p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-semibold text-ink">{printer.name}</p>
                      <p className="mt-0.5 text-[11px] text-ink-3">{printer.city} · {printer.turnaround}</p>
                    </div>
                    <span className="text-[12px] font-semibold text-leaf">{printer.onTime}%</span>
                  </div>
                  <p className="mt-2 text-[11px] text-ink-2">{printer.completed} albums completed · on-time rate</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <Panel>
            <h2 className="font-display text-[20px]">The design loop</h2>
            <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-ink-2">
              Every design version waits here. Forward it to the customer, or return it with a
              required note. The designer sees “Admin asked” on returned versions. Printing starts
              only after the customer approves and the advance is paid.
            </p>
          </Panel>

          {reviewOrders.length === 0 ? (
            <Panel className="text-[13px] text-ink-2">
              No design has been sent yet. When a designer sends a version, it lands here.
            </Panel>
          ) : null}

          {reviewOrders.map((order) => {
            const latest = order.designs.at(-1)!;
            const advancePending =
              ["approved", "printing", "quality_check"].includes(order.stage) && !order.advancePaidAt;
            return (
              <Panel key={order.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
                      {order.code} <StatusPill status={order.stage} />
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          latest.status === "sent" && "bg-marigold-soft text-marigold-deep",
                          latest.status === "returned" && "bg-temple-soft text-temple",
                          latest.status === "forwarded" && "bg-sage text-ink",
                          latest.status === "approved" && "bg-leaf-soft text-leaf",
                        )}
                      >
                        v{latest.version} · {DESIGN_STATUS_LABELS[latest.status]}
                      </span>
                      {advancePending && (
                        <span className="rounded-full bg-marigold-soft px-2 py-0.5 text-[10px] font-semibold text-marigold-deep">
                          Advance pending
                        </span>
                      )}
                    </p>
                    <h2 className="mt-1.5 font-display text-[20px] leading-snug">
                      {order.customer.name} · {order.photographer.business}
                    </h2>
                    <p className="mt-1 text-[11px] text-ink-2">
                      {order.packageName} · {order.pages} pages · designer {order.designer?.name ?? "not assigned"}
                    </p>
                  </div>
                  <Link
                    to={`/albums/${order.id}`}
                    className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-ink-2 hover:bg-paper hover:text-ink"
                  >
                    Open order <ArrowUpRight className="h-3 w-3" aria-hidden />
                  </Link>
                </div>

                <div className="mt-3 grid gap-3 border-t border-line pt-3 md:grid-cols-2">
                  <div className="rounded-[10px] border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] font-semibold text-ink">
                        v{latest.version} · {latest.pages} pages
                      </p>
                      <a
                        href={latest.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-2 hover:text-ink"
                      >
                        {latest.kind === "link" ? "Open link" : "Open file"}
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-3">
                      Sent {timeAgo(latest.sentAt)} by {latest.sentBy}
                      {latest.reviewedAt ? ` · reviewed ${timeAgo(latest.reviewedAt)}` : ""}
                    </p>
                    {latest.note && (
                      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-2">{latest.note}</p>
                    )}
                    {latest.reviewNote && latest.status === "returned" && (
                      <p className="mt-1.5 rounded-[8px] bg-temple-soft px-2 py-1 text-[11px] leading-relaxed text-temple">
                        Returned: {latest.reviewNote}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {latest.status === "sent" && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => {
                              setReviewing({ order, version: latest.version, decision: "forward" });
                              setReviewNote("");
                            }}
                          >
                            Forward to customer
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setReviewing({ order, version: latest.version, decision: "return" });
                              setReviewNote("");
                            }}
                          >
                            Return to designer
                          </Button>
                        </>
                      )}
                      {latest.status === "returned" && (
                        <p className="text-[11px] text-ink-2">Waiting for the designer to resend.</p>
                      )}
                      {latest.status === "forwarded" && (
                        <p className="text-[11px] text-ink-2">With the customer for review.</p>
                      )}
                      {latest.status === "approved" && advancePending && (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={markAdvance.isPending}
                          onClick={() => markAdvance.mutate(order)}
                        >
                          Mark advance paid
                        </Button>
                      )}
                      {latest.status === "approved" && !advancePending && (
                        <p className="text-[11px] text-leaf">Approved. Advance recorded.</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-ink">Version history</p>
                    <ol className="mt-1.5 space-y-1.5">
                      {[...order.designs].reverse().map((design) => (
                        <li key={design.version} className="flex flex-wrap items-baseline gap-x-2 text-[11px]">
                          <span className="font-semibold text-ink">v{design.version}</span>
                          <span className="text-ink-2">{DESIGN_STATUS_LABELS[design.status]}</span>
                          <span className="text-ink-3">{dateTimeLabel(design.sentAt)}</span>
                        </li>
                      ))}
                    </ol>
                    {order.revisionNotes.length > 0 && (
                      <p className="mt-2 text-[11px] leading-relaxed text-ink-3">
                        {order.revisionNotes.length} revision note
                        {order.revisionNotes.length === 1 ? "" : "s"} on this album
                      </p>
                    )}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(reviewing)}
        onOpenChange={(open) => !open && setReviewing(null)}
        title={reviewing?.decision === "forward" ? "Forward the design" : "Return the design"}
        description={
          reviewing
            ? `${reviewing.order.code} · design v${reviewing.version} · ${reviewing.order.customer.name}`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setReviewing(null)}>Cancel</Button>
            <Button
              loading={review.isPending}
              disabled={reviewing?.decision === "return" && reviewNote.trim().length < 4}
              onClick={() => review.mutate()}
            >
              {reviewing?.decision === "forward" ? "Forward to customer" : "Return to designer"}
            </Button>
          </>
        }
      >
        {reviewing?.decision === "forward" ? (
          <div className="space-y-3">
            <p className="text-[13px] leading-relaxed text-ink-2">
              The customer sees design v{reviewing.version} and can approve it or ask for changes.
              The order moves to “Draft proof ready”.
            </p>
            <Field label="Note for the customer" htmlFor="forward-note" requirement="optional">
              <Textarea
                id="forward-note"
                className="min-h-[80px]"
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
                placeholder="The spreads follow the wedding day in order."
              />
            </Field>
          </div>
        ) : (
          <Field
            label="What should the designer change?"
            htmlFor="return-note"
            requirement="required"
            hint="The designer sees this as “Admin asked” in the revision notes."
          >
            <Textarea
              id="return-note"
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
              placeholder="Page 6 is too dark. Swap the family group on page 9."
            />
          </Field>
        )}
      </Dialog>

      <Dialog
        open={Boolean(doorOrder)}
        onOpenChange={(open) => !open && setDoorOrder(null)}
        title="Door details for delivery"
        description={doorOrder ? `${doorOrder.code} · ${doorOrder.customer.name}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDoorOrder(null)}>Cancel</Button>
            <Button
              loading={saveDoor.isPending}
              disabled={door.address.trim().length < 8}
              onClick={() => saveDoor.mutate()}
            >
              Save door details
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full address" htmlFor="door-address" requirement="required">
            <Textarea
              id="door-address"
              className="min-h-[72px]"
              value={door.address}
              onChange={(event) => setDoor((current) => ({ ...current, address: event.target.value }))}
              placeholder="12/3, Bharathi Street, Fairlands, Salem 636016"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Landmark" htmlFor="door-landmark" requirement="optional">
              <Input
                id="door-landmark"
                value={door.landmark}
                onChange={(event) => setDoor((current) => ({ ...current, landmark: event.target.value }))}
                placeholder="Opposite the water tank"
              />
            </Field>
            <Field label="Area" htmlFor="door-area" requirement="optional" hint="Groups the run by part of town.">
              <Input
                id="door-area"
                value={door.area}
                onChange={(event) => setDoor((current) => ({ ...current, area: event.target.value }))}
                placeholder="Fairlands"
              />
            </Field>
            <Field label="Delivery window" htmlFor="door-window" requirement="optional">
              <Input
                id="door-window"
                value={door.window}
                onChange={(event) => setDoor((current) => ({ ...current, window: event.target.value }))}
                placeholder="10 am – 1 pm"
              />
            </Field>
            <Field label="Phone at the door" htmlFor="door-phone" requirement="optional" hint="Leave empty to use the customer's account phone.">
              <Input
                id="door-phone"
                value={door.phone}
                onChange={(event) => setDoor((current) => ({ ...current, phone: event.target.value }))}
                placeholder="+91 98430 22110"
              />
            </Field>
          </div>
          <Field label="Special instructions" htmlFor="door-instructions" requirement="optional">
            <Textarea
              id="door-instructions"
              className="min-h-[72px]"
              value={door.instructions}
              onChange={(event) => setDoor((current) => ({ ...current, instructions: event.target.value }))}
              placeholder="Call on arrival. Hand the album to the customer's mother."
            />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(assigning)}
        onOpenChange={(open) => !open && setAssigning(null)}
        title="Assign the album"
        description={assigning ? `${assigning.code} · ${assigning.customer.name}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAssigning(null)}>Cancel</Button>
            <Button loading={assign.isPending} onClick={() => assign.mutate()}>Save assignment</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Designer" htmlFor="admin-designer">
            <Select id="admin-designer" value={designerId} onChange={(event) => setDesignerId(event.target.value)}>
              <option value="">Keep unassigned</option>
              {(partners.data?.designersLoad ?? []).map((designer) => (
                <option key={designer.id} value={designer.id}>
                  {designer.name} · {designer.activeLoad} active
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Printer" htmlFor="admin-printer">
            <Select id="admin-printer" value={printerId} onChange={(event) => setPrinterId(event.target.value)}>
              <option value="">Not decided</option>
              {(partners.data?.printers ?? []).map((printer) => (
                <option key={printer.id} value={printer.id}>{printer.name}</option>
              ))}
            </Select>
          </Field>
          {assigning?.stage === "collecting" && designerId && (
            <p className="rounded-[10px] bg-marigold-soft px-3 py-2 text-[12px] text-ink-2">
              Saving a designer moves this order to “Designer assigned” and notifies them.
            </p>
          )}
        </div>
      </Dialog>
    </div>
  );
}
