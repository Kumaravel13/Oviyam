import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DeliveryOrderDto } from "@oviyam/shared";
import {
  AlertTriangle,
  Check,
  Copy,
  MapPin,
  PackageCheck,
  Phone,
  Truck,
  Wallet,
} from "lucide-react";
import { get, post } from "../lib/api";
import { dateTimeLabel, timeAgo } from "../lib/format";
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  Panel,
  Skeleton,
  Tab,
  TabPanel,
  TabsList,
  TabsRoot,
  Textarea,
  useToast,
} from "../components/ui";
import { Kpi, StatusPill } from "../components/domain";

type TabKey = "road" | "history";

const onRoad = (order: DeliveryOrderDto) => ["quality_check", "shipping"].includes(order.stage);
const inHistory = (order: DeliveryOrderDto) =>
  ["delivered", "receipt_confirmed"].includes(order.stage);

const mapsUrl = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export function DeliveryWorkspace() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<TabKey>("road");
  const [deliverOrder, setDeliverOrder] = useState<DeliveryOrderDto | null>(null);
  const [receiverName, setReceiverName] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [failedOrder, setFailedOrder] = useState<DeliveryOrderDto | null>(null);
  const [failedReason, setFailedReason] = useState("");

  const queue = useQuery({
    queryKey: ["delivery", "queue"],
    queryFn: () => get<DeliveryOrderDto[]>("/delivery/queue"),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["delivery", "queue"] });
    void queryClient.invalidateQueries({ queryKey: ["albums"] });
  };

  const confirmPickup = useMutation({
    mutationFn: (order: DeliveryOrderDto) =>
      post<DeliveryOrderDto>(`/albums/${order.id}/transition`, { to: "shipping" }),
    onSuccess: (order) => {
      refresh();
      toast.push({
        title: "Pickup confirmed",
        body: order.trackingCode ? `Tracking ${order.trackingCode}. The album is out for delivery.` : undefined,
      });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not confirm the pickup",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const deliver = useMutation({
    mutationFn: (order: DeliveryOrderDto) =>
      post<DeliveryOrderDto>(`/albums/${order.id}/deliver`, {
        receiverName: receiverName.trim(),
        note: deliveryNote.trim() || undefined,
      }),
    onSuccess: () => {
      refresh();
      setDeliverOrder(null);
      setReceiverName("");
      setDeliveryNote("");
      toast.push({ title: "Delivery recorded", body: "The customer was told to confirm receipt." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not record the delivery",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const failed = useMutation({
    mutationFn: (order: DeliveryOrderDto) =>
      post<DeliveryOrderDto>(`/albums/${order.id}/failed-attempt`, { reason: failedReason.trim() }),
    onSuccess: () => {
      refresh();
      setFailedOrder(null);
      setFailedReason("");
      toast.push({ title: "Failed attempt reported", body: "The admin will follow up with the customer." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not report the attempt",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const orders = queue.data ?? [];

  // Today's run is grouped by area so the person drives one part of town at a time.
  const roadOrders = useMemo(
    () =>
      [...orders]
        .filter(onRoad)
        .sort((a, b) => (a.door.area ?? "zzz").localeCompare(b.door.area ?? "zzz")),
    [orders],
  );
  const historyOrders = useMemo(
    () =>
      [...orders]
        .filter(inHistory)
        .sort((a, b) => (b.deliveredAt ?? "").localeCompare(a.deliveredAt ?? "")),
    [orders],
  );

  async function copyTracking(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.push({ title: "Tracking copied", body: code });
    } catch {
      toast.push({ tone: "error", title: "Could not copy the tracking code", body: code });
    }
  }

  if (queue.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1000px] space-y-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-20 w-full rounded-[14px]" />
        <Skeleton className="h-56 w-full rounded-[14px]" />
      </div>
    );
  }

  const pickupPending = orders.filter((order) => order.stage === "quality_check");
  const outForDelivery = orders.filter((order) => order.stage === "shipping");
  const handedOver = orders.filter((order) => order.stage === "delivered");
  const receiptConfirmed = orders.filter((order) => order.stage === "receipt_confirmed");

  function DoorDetails({ order }: { order: DeliveryOrderDto }) {
    const phone = order.door.phone?.trim();
    const address = order.door.address?.trim();
    const destination = [address, order.door.landmark, order.door.area].filter(Boolean).join(", ");

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="font-display text-[19px] leading-snug text-ink">{order.door.name}</p>
          {phone ? (
            <a
              href={`tel:${phone.replace(/[^+\d]/g, "")}`}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-deep"
            >
              <Phone className="h-4 w-4" aria-hidden /> {phone}
            </a>
          ) : (
            <span className="text-[12px] text-ink-3">No phone number on the order</span>
          )}
        </div>

        {address ? (
          <div>
            <p className="text-[11px] font-semibold text-ink-2">Address</p>
            <p className="mt-1 text-[14px] leading-relaxed text-ink">
              {address}
              {order.door.landmark ? (
                <>
                  <br />
                  <span className="text-ink-2">Landmark: {order.door.landmark}</span>
                </>
              ) : null}
            </p>
            <a
              href={mapsUrl(destination)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-[13px] font-semibold text-ink transition-colors hover:border-ink-3 hover:bg-paper"
            >
              <MapPin className="h-4 w-4" aria-hidden /> Open in Maps
            </a>
          </div>
        ) : (
          <p className="flex gap-2 rounded-[10px] bg-marigold-soft px-3 py-2 text-[12px] leading-relaxed text-ink-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            The admin has not added the door details yet. Call the office before you leave.
          </p>
        )}

        <dl className="grid grid-cols-2 gap-3 text-[12px]">
          <div>
            <dt className="text-[11px] text-ink-3">Delivery window</dt>
            <dd className="mt-0.5 font-medium text-ink">{order.door.window || "Any time today"}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-3">Area</dt>
            <dd className="mt-0.5 font-medium text-ink">{order.door.area || "Not grouped"}</dd>
          </div>
        </dl>

        {order.door.instructions && (
          <div className="rounded-[10px] border border-line bg-paper/60 px-3 py-2">
            <p className="text-[11px] font-semibold text-ink">Special instructions</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">{order.door.instructions}</p>
          </div>
        )}
      </div>
    );
  }

  function AlbumSummary({ order }: { order: DeliveryOrderDto }) {
    return (
      <div className="rounded-[10px] border border-line p-3">
        <p className="text-[11px] font-semibold text-ink">Album in hand</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">
          {order.packageName} · {order.pages} pages · {order.code}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-temple-soft px-2 py-0.5 text-[10px] font-semibold text-temple">
            <AlertTriangle className="h-3 w-3" aria-hidden /> Fragile — keep flat
          </span>
          {order.trackingCode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-paper-deep px-2 py-0.5 font-mono text-[10px] text-ink-2">
              {order.trackingCode}
              <button
                type="button"
                onClick={() => void copyTracking(order.trackingCode!)}
                className="rounded-full p-0.5 text-ink-3 transition-colors hover:text-ink"
                aria-label={`Copy tracking code ${order.trackingCode}`}
              >
                <Copy className="h-3 w-3" aria-hidden />
              </button>
            </span>
          )}
        </div>
        <div className="mt-2 border-t border-line pt-2">
          <p className="text-[11px] font-semibold text-ink">Pick up from</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">
            {order.pickup ? (
              <>
                {order.pickup.name}
                {order.pickup.city ? ` · ${order.pickup.city}` : ""}
                {order.pickup.address ? (
                  <>
                    <br />
                    {order.pickup.address}
                  </>
                ) : null}
              </>
            ) : (
              "Print partner not assigned yet. Ask the admin."
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <h1 className="text-[32px] leading-tight sm:text-[38px]">My deliveries</h1>
      <p className="mt-1.5 max-w-2xl text-[13px] text-ink-2">
        Every detail you need at the door. Pick up from the print partner, record the handover,
        and report a failed attempt so the admin can follow up.
      </p>

      <div className="mt-4 flex items-start gap-2 rounded-[12px] border border-leaf/40 bg-leaf-soft px-3.5 py-3">
        <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden />
        <p className="text-[12px] font-medium leading-relaxed text-ink">
          Balance is paid online, do not collect cash.
        </p>
      </div>

      <Panel className="mt-4">
        <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-4">
          <Kpi label="Pickup pending" value={pickupPending.length} note="Quality check passed" />
          <Kpi label="Out for delivery" value={outForDelivery.length} />
          <Kpi label="Handed over" value={handedOver.length} note="Waiting for the receipt" />
          <Kpi label="Receipt confirmed" value={receiptConfirmed.length} note="Finished" />
        </div>
      </Panel>

      {orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Truck className="h-5 w-5" />}
            title="No deliveries assigned yet"
            body="An album appears here after it passes quality check. Unclaimed pickups are open to every partner; once you confirm a pickup it stays with you."
          />
        </div>
      ) : (
        <TabsRoot value={tab} onValueChange={(value) => setTab(value as TabKey)} className="mt-5">
          <TabsList>
            <Tab value="road">On the road {roadOrders.length}</Tab>
            <Tab value="history">History {historyOrders.length}</Tab>
          </TabsList>

          <TabPanel value="road" className="mt-4 space-y-4">
            {roadOrders.length === 0 ? (
              <Panel className="text-[13px] text-ink-2">
                Nothing on the road right now. New pickups appear here as soon as quality check is done.
              </Panel>
            ) : null}

            {roadOrders.map((order) => (
              <Panel key={order.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
                      {order.code} <StatusPill status={order.stage} />
                      <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[10px] text-ink-2">
                        {order.packageName}
                      </span>
                    </p>
                    <div className="mt-2">
                      <DoorDetails order={order} />
                    </div>
                  </div>
                  <div className="w-full space-y-2 sm:w-auto sm:min-w-[210px]">
                    {order.stage === "quality_check" && (
                      <Button
                        block
                        size="lg"
                        loading={confirmPickup.isPending}
                        onClick={() => confirmPickup.mutate(order)}
                      >
                        <PackageCheck className="h-4 w-4" /> Confirm pickup
                      </Button>
                    )}
                    {order.stage === "shipping" && (
                      <>
                        <Button
                          block
                          size="lg"
                          onClick={() => {
                            setDeliverOrder(order);
                            setReceiverName("");
                            setDeliveryNote("");
                          }}
                        >
                          <Check className="h-4 w-4" /> Mark delivered
                        </Button>
                        <Button
                          block
                          size="lg"
                          variant="secondary"
                          onClick={() => {
                            setFailedOrder(order);
                            setFailedReason("");
                          }}
                        >
                          Report a failed attempt
                        </Button>
                      </>
                    )}
                    <Link
                      to={`/albums/${order.id}`}
                      className="inline-flex min-h-11 w-full items-center justify-center text-[12px] font-medium text-ink-2 underline hover:text-ink"
                    >
                      Order details
                    </Link>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
                  <AlbumSummary order={order} />
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-ink">Customer note</p>
                    <p className="text-[12px] leading-relaxed text-ink-2">
                      {order.customerNote || "The customer left no note for this delivery."}
                    </p>
                    {order.failedAttempt && (
                      <p className="flex gap-1.5 rounded-[10px] bg-temple-soft px-2.5 py-2 text-[11px] leading-relaxed text-temple">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                        Attempt failed {timeAgo(order.failedAttempt.at)}: {order.failedAttempt.reason}
                      </p>
                    )}
                  </div>
                </div>
              </Panel>
            ))}
          </TabPanel>

          <TabPanel value="history" className="mt-4 space-y-4">
            {historyOrders.length === 0 ? (
              <Panel className="text-[13px] text-ink-2">
                No completed deliveries yet. Finished handovers move here with the receiver's name.
              </Panel>
            ) : null}

            {historyOrders.map((order) => (
              <Panel key={order.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
                      {order.code} <StatusPill status={order.stage} />
                      {order.deliveredAt && (
                        <span>{dateTimeLabel(order.deliveredAt)}</span>
                      )}
                    </p>
                    <h2 className="mt-1.5 font-display text-[20px] leading-snug">{order.door.name}</h2>
                    <p className="mt-1 text-[12px] text-ink-2">
                      {order.packageName} · {order.door.area || "Area not recorded"}
                    </p>
                  </div>
                  <Link
                    to={`/albums/${order.id}`}
                    className="inline-flex h-11 items-center px-2 text-[12px] font-medium text-ink-2 underline hover:text-ink"
                  >
                    Order details
                  </Link>
                </div>
                <dl className="mt-3 grid gap-3 border-t border-line pt-3 text-[12px] sm:grid-cols-3">
                  <div>
                    <dt className="text-[11px] text-ink-3">Received by</dt>
                    <dd className="mt-0.5 font-medium text-ink">{order.receiverName || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-ink-3">Tracking</dt>
                    <dd className="mt-0.5 font-mono text-[12px] text-ink">{order.trackingCode || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-ink-3">Receipt</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {order.stage === "receipt_confirmed" ? "Customer confirmed" : "Waiting for the customer"}
                    </dd>
                  </div>
                </dl>
              </Panel>
            ))}
          </TabPanel>
        </TabsRoot>
      )}

      <Panel className="mt-5">
        <h2 className="font-display text-[20px]">At the door</h2>
        <ol className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-ink-2">
          {[
            "Check the album is flat and undamaged before you leave the print partner",
            "Call the customer when you are ten minutes away",
            "Ask for the receiver's name and record it in the handover",
            "Report a failed attempt with the reason; the admin follows up",
            "Never collect cash — the balance is paid online",
          ].map((line, index) => (
            <li key={line} className="flex gap-2">
              <span className="text-[10px] font-semibold text-marigold-deep">0{index + 1}</span>
              {line}
            </li>
          ))}
        </ol>
      </Panel>

      <Dialog
        open={Boolean(deliverOrder)}
        onOpenChange={(open) => !open && setDeliverOrder(null)}
        title="Record the handover"
        description={
          deliverOrder
            ? `${deliverOrder.code} · ${deliverOrder.door.name}. The receiver's name is the proof of delivery.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeliverOrder(null)}>Cancel</Button>
            <Button
              loading={deliver.isPending}
              disabled={receiverName.trim().length < 2}
              onClick={() => deliverOrder && deliver.mutate(deliverOrder)}
            >
              Mark delivered
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field
            label="Who took the album?"
            htmlFor="receiver-name"
            requirement="required"
            hint="Type the name of the person at the door."
          >
            <input
              id="receiver-name"
              className="field"
              value={receiverName}
              onChange={(event) => setReceiverName(event.target.value)}
              placeholder="Lakshmi M."
              autoComplete="off"
            />
          </Field>
          <Field label="Note" htmlFor="delivery-note" requirement="optional">
            <Textarea
              id="delivery-note"
              className="min-h-[80px]"
              value={deliveryNote}
              onChange={(event) => setDeliveryNote(event.target.value)}
              placeholder="Handed to the customer's mother; the album is gift-wrapped."
            />
          </Field>
          <p className="rounded-[10px] bg-paper-deep px-3 py-2 text-[11px] leading-relaxed text-ink-2">
            Do not collect money. The balance is paid online.
          </p>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(failedOrder)}
        onOpenChange={(open) => !open && setFailedOrder(null)}
        title="Report a failed attempt"
        description={failedOrder ? `${failedOrder.code} · ${failedOrder.door.name}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setFailedOrder(null)}>Cancel</Button>
            <Button
              loading={failed.isPending}
              disabled={failedReason.trim().length < 4}
              onClick={() => failedOrder && failed.mutate(failedOrder)}
            >
              Report to admin
            </Button>
          </>
        }
      >
        <Field
          label="What happened?"
          htmlFor="failed-reason"
          requirement="required"
          hint="For example: nobody at home, the phone was switched off, or the address was wrong."
        >
          <Textarea
            id="failed-reason"
            value={failedReason}
            onChange={(event) => setFailedReason(event.target.value)}
            placeholder="Nobody at home. I called twice and the phone was switched off."
          />
        </Field>
      </Dialog>
    </div>
  );
}
