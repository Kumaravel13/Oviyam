import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ALBUM_STAGE_LABELS,
  DESIGN_STATUS_LABELS,
  REVISION_SOURCE_LABELS,
  type AlbumOrderDto,
} from "@oviyam/shared";
import { ArrowLeft, Check, PackageCheck, Truck } from "lucide-react";
import { get, post } from "../lib/api";
import { dateLabel, dateTimeLabel, inr } from "../lib/format";
import { useSession } from "../lib/session";
import {
  Button,
  ButtonLink,
  Dialog,
  Field,
  Panel,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from "../components/ui";
import { ProofGallery, StageTracker, StatusPill, UploadButton } from "../components/domain";

interface Partners {
  designersLoad: { id: string; name: string; activeLoad: number }[];
  printers: { id: string; name: string; city: string; turnaround: string }[];
}

export function AlbumDetail() {
  const { id = "" } = useParams();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionNote, setRevisionNote] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);
  const [designerId, setDesignerId] = useState("");
  const [printerId, setPrinterId] = useState("pr1");
  const [proofIds, setProofIds] = useState<string[]>([]);
  const [proofNote, setProofNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const album = useQuery({
    queryKey: ["album", id],
    queryFn: () => get<AlbumOrderDto>(`/albums/${id}`),
    retry: false,
  });

  const partners = useQuery({
    queryKey: ["partners"],
    queryFn: () => get<Partners>("/admin/partners"),
    enabled: user?.role === "admin" && assignOpen,
  });

  function refresh(result: AlbumOrderDto) {
    queryClient.setQueryData(["album", id], result);
    void queryClient.invalidateQueries({ queryKey: ["albums"] });
    void queryClient.invalidateQueries({ queryKey: ["bookings"] });
  }

  function failure(error: unknown) {
    setActionError(error instanceof Error ? error.message : "That action could not be completed");
    toast.push({ tone: "error", title: "Action failed", body: error instanceof Error ? error.message : undefined });
  }

  const transition = useMutation({
    mutationFn: ({ to, note }: { to: string; note?: string }) =>
      post<AlbumOrderDto>(`/albums/${id}/transition`, { to, note }),
    onSuccess: (result) => {
      refresh(result);
      toast.push({ title: "Order updated", body: `Moved to ${ALBUM_STAGE_LABELS[result.stage]}.` });
    },
    onError: failure,
  });

  const approve = useMutation({
    mutationFn: () => post<AlbumOrderDto>(`/albums/${id}/approve`),
    onSuccess: (result) => {
      refresh(result);
      toast.push({ title: "Proof approved", body: "The album can move to printing." });
    },
    onError: failure,
  });

  const requestRevision = useMutation({
    mutationFn: () => post<AlbumOrderDto>(`/albums/${id}/revision`, { note: revisionNote }),
    onSuccess: (result) => {
      refresh(result);
      setRevisionOpen(false);
      setRevisionNote("");
      toast.push({ title: "Revision requested", body: "Your notes were sent to the designer." });
    },
    onError: failure,
  });

  const confirmReceipt = useMutation({
    mutationFn: () => post<AlbumOrderDto>(`/albums/${id}/confirm-receipt`),
    onSuccess: (result) => {
      refresh(result);
      toast.push({ title: "Receipt confirmed", body: "Thank you — the album journey is complete." });
    },
    onError: failure,
  });

  const submitProof = useMutation({
    mutationFn: () => post<AlbumOrderDto>(`/albums/${id}/proof`, { mediaIds: proofIds, note: proofNote || undefined }),
    onSuccess: (result) => {
      refresh(result);
      setProofIds([]);
      setProofNote("");
      toast.push({ title: "Proof sent", body: "The customer has been notified." });
    },
    onError: failure,
  });

  const recordDeliveryProof = useMutation({
    mutationFn: (mediaId: string) => post<AlbumOrderDto>(`/albums/${id}/delivery-proof`, { mediaId }),
    onSuccess: (result) => {
      refresh(result);
      toast.push({ title: "Delivery proof attached" });
    },
    onError: failure,
  });

  const assign = useMutation({
    mutationFn: () =>
      post<AlbumOrderDto>(`/albums/${id}/assign`, {
        designerId: designerId || undefined,
        printerId: printerId || undefined,
      }),
    onSuccess: (result) => {
      refresh(result);
      setAssignOpen(false);
      toast.push({ title: "Partners assigned", body: "The designer and printer are recorded." });
    },
    onError: failure,
  });

  if (album.isLoading) {
    return (
      <div className="mx-auto grid w-full max-w-[1100px] gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <Skeleton className="h-[420px] rounded-[14px]" />
        <Skeleton className="h-72 rounded-[14px]" />
      </div>
    );
  }

  if (album.isError || !album.data) {
    return (
      <div className="mx-auto w-full max-w-[620px] py-16">
        <Panel>
          <h1 className="text-[26px]">Album order unavailable</h1>
          <p className="mt-2 text-[13px] text-ink-2">
            This order may belong to another workspace, or the link has expired.
          </p>
          <div className="mt-5">
            <Link to="/bookings" className="link text-[13px] font-semibold">Back to my bookings</Link>
          </div>
        </Panel>
      </div>
    );
  }

  const order = album.data;
  const role = user?.role;
  const providerLabel = order.provider === "oviyam" ? "Oviyam album service" : "Studio album";
  const canProof =
    role === "photographer" &&
    order.provider === "photographer" &&
    ["designing", "revision"].includes(order.stage);
  const canDesign =
    role === "designer" &&
    order.provider === "oviyam" &&
    ["design_assigned", "revision"].includes(order.stage);
  const canApprove = role === "customer" && ["proof_ready", "design_ready"].includes(order.stage);
  const canRevise = canApprove;
  const canReceipt = role === "customer" && order.stage === "delivered";

  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <Link to={role === "customer" ? "/bookings" : role === "admin" ? "/admin/orders" : role === "designer" ? "/designer" : role === "delivery" ? "/delivery" : "/studio?section=albums"} className="inline-flex items-center gap-1.5 text-[12px] text-ink-2 hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
            {order.code}
            <StatusPill status={order.stage} />
            <span className="rounded-full bg-paper-deep px-2.5 py-1 text-[10px] font-semibold text-ink-2">{providerLabel}</span>
          </p>
          <h1 className="mt-2 text-[32px] leading-tight sm:text-[38px]">
            {order.packageName} for {order.customer.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-[13px] text-ink-2">
            {order.photographer.business} · {order.photosSelected} photographs · {order.pages || "—"} pages
          </p>
        </div>
        {order.trackingCode && (
          <div className="rounded-[10px] border border-line bg-surface px-3.5 py-2 text-right">
            <p className="text-[10px] text-ink-3">Tracking</p>
            <p className="font-mono text-[13px] font-semibold text-ink">{order.trackingCode}</p>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="min-w-0 space-y-5">
          {role === "photographer" && order.provider === "oviyam" && (
            <div className="rounded-[12px] border border-line bg-sage/50 px-4 py-3">
              <p className="text-[12px] font-semibold text-ink">Oviyam-managed album</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">
                Design and printing are handled by Oviyam. You can follow the stages; the designer and
                admin move the work forward.
              </p>
            </div>
          )}

          <Panel>
            <h2 className="font-display text-[20px]">Journey</h2>
            <div className="mt-4">
              <StageTracker provider={order.provider} stage={order.stage} history={order.stageHistory} />
            </div>
          </Panel>

          {order.designs.length > 0 && (
            <Panel>
              <h2 className="font-display text-[20px]">Design versions</h2>
              <p className="mt-0.5 text-[12px] text-ink-2">
                Each version goes to the admin first. Only a forwarded version is shared with the customer.
              </p>
              <ol className="mt-3 space-y-2">
                {[...order.designs].reverse().map((design) => (
                  <li key={design.version} className="rounded-[10px] border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-ink">
                        v{design.version}
                        <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[10px] font-medium text-ink-2">
                          {DESIGN_STATUS_LABELS[design.status]}
                        </span>
                        <span className="text-[11px] font-normal text-ink-3">
                          {design.pages} pages · {dateTimeLabel(design.sentAt)}
                        </span>
                      </p>
                      {design.status !== "returned" && (
                        <a
                          href={design.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-medium text-ink-2 underline hover:text-ink"
                        >
                          {design.kind === "link" ? "Open the design link" : "Open the design file"}
                        </a>
                      )}
                    </div>
                    {design.note && (
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{design.note}</p>
                    )}
                    {design.reviewNote && design.status === "returned" && (
                      <p className="mt-1 text-[11px] leading-relaxed text-temple">
                        Admin asked: {design.reviewNote}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </Panel>
          )}

          {(canProof || order.proofs.length > 0) && (
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px]">Proofs</h2>
                  <p className="mt-0.5 text-[12px] text-ink-2">
                    {order.proofs.length
                      ? `${order.proofs.length} spread${order.proofs.length === 1 ? "" : "s"} shared.`
                      : "No proof has been shared yet."}
                  </p>
                </div>
                {order.stage === "revision" && <StatusPill status="revision" />}
              </div>

              {order.proofs.length > 0 && (
                <div className="mt-4">
                  <ProofGallery proofs={order.proofs} code={order.code} />
                </div>
              )}

              {canDesign && (
                <div className="mt-4 rounded-[12px] border border-line bg-paper/60 p-4">
                  <p className="text-[12px] font-semibold text-ink">Send your design to the admin</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">
                    Each version is numbered and waits for the admin. Use the design queue to send the
                    file or link, the pages, and the pre-send checklist.
                  </p>
                  <ButtonLink to="/designer" size="sm" className="mt-3">
                    Open the design queue
                  </ButtonLink>
                </div>
              )}

              {canProof && (
                <div className="mt-4 rounded-[12px] border border-line bg-paper/60 p-4">
                  <p className="text-[12px] font-semibold text-ink">Send a proof to the customer</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">
                    Upload the spreads, then share them for review. Printing stays blocked until the customer approves.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <UploadButton
                      kind="proof"
                      label="Add spread"
                      onUploaded={(media) => setProofIds((current) => [...current, media.id])}
                    />
                    {proofIds.length > 0 && (
                      <span className="text-[11px] text-ink-2">{proofIds.length} ready to send</span>
                    )}
                  </div>
                  <Field label="Note for the customer" htmlFor="proof-note" className="mt-3">
                    <Textarea
                      id="proof-note"
                      className="min-h-[72px]"
                      value={proofNote}
                      onChange={(event) => setProofNote(event.target.value)}
                      placeholder="First draft — the second spread uses the temple sequence."
                    />
                  </Field>
                  <Button
                    size="sm"
                    className="mt-2"
                    disabled={proofIds.length === 0}
                    loading={submitProof.isPending}
                    onClick={() => submitProof.mutate()}
                  >
                    Send proof
                  </Button>
                </div>
              )}
            </Panel>
          )}

          {order.revisionNotes.length > 0 && (
            <Panel>
              <h2 className="font-display text-[20px]">Revision notes</h2>
              <ul className="mt-3 space-y-3">
                {order.revisionNotes.map((note) => (
                  <li key={`${note.at}-${note.note}`} className="border-l-2 border-marigold pl-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-ink-3">
                      {REVISION_SOURCE_LABELS[note.source]}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">{note.note}</p>
                    <p className="mt-1 text-[10px] text-ink-3">{note.by} · {dateTimeLabel(note.at)}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {order.deliveryProof && (
            <Panel>
              <h2 className="font-display text-[20px]">Delivery proof</h2>
              <p className="mt-0.5 text-[12px] text-ink-2">Recorded by the delivery partner at handover.</p>
              <img
                src={order.deliveryProof.url}
                alt={order.deliveryProof.alt ?? "Delivery proof"}
                className="mt-3 max-h-[320px] w-full rounded-[10px] border border-line bg-viewer object-cover"
              />
            </Panel>
          )}

          <Panel>
            <h2 className="font-display text-[20px]">Actions</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {canApprove && (
                <>
                  <Button loading={approve.isPending} onClick={() => approve.mutate()}>
                    <Check className="h-4 w-4" /> Approve the proof
                  </Button>
                  <Button variant="secondary" onClick={() => setRevisionOpen(true)}>
                    Request changes
                  </Button>
                </>
              )}

              {canReceipt && (
                <Button loading={confirmReceipt.isPending} onClick={() => confirmReceipt.mutate()}>
                  <PackageCheck className="h-4 w-4" /> Confirm album received
                </Button>
              )}

              {role === "admin" && (
                <>
                  <Button variant="secondary" onClick={() => setAssignOpen(true)}>
                    Assign designer & printer
                  </Button>
                  {order.stage === "approved" && (
                    <Button
                      loading={transition.isPending}
                      onClick={() => transition.mutate({ to: "printing" })}
                    >
                      Send to printing
                    </Button>
                  )}
                  {order.stage === "printing" && (
                    <Button
                      loading={transition.isPending}
                      onClick={() => transition.mutate({ to: "quality_check" })}
                    >
                      Mark quality check passed
                    </Button>
                  )}
                </>
              )}

              {role === "delivery" && (
                <>
                  {order.stage === "quality_check" && (
                    <Button
                      loading={transition.isPending}
                      onClick={() => transition.mutate({ to: "shipping" })}
                    >
                      <Truck className="h-4 w-4" /> Hand to delivery
                    </Button>
                  )}
                  {order.stage === "shipping" && (
                    <p className="text-[12px] text-ink-2">
                      Mark the handover from My deliveries, so the receiver's name is recorded.
                    </p>
                  )}
                  {["shipping", "delivered"].includes(order.stage) && (
                    <UploadButton
                      kind="delivery"
                      label={order.deliveryProof ? "Replace delivery proof" : "Add delivery proof"}
                      onUploaded={(media) => recordDeliveryProof.mutate(media.id)}
                    />
                  )}
                  {(order.stage === "delivered" || order.stage === "receipt_confirmed") && (
                    <p className="text-[12px] text-ink-2">
                      Delivery recorded. {order.stage === "receipt_confirmed" ? "The customer confirmed receipt." : "Waiting for the customer to confirm receipt."}
                    </p>
                  )}
                </>
              )}

              {role === "photographer" && order.provider === "photographer" && (
                <>
                  {order.stage === "requested" && (
                    <Button onClick={() => transition.mutate({ to: "accepted" })}>Accept album request</Button>
                  )}
                  {order.stage === "accepted" && (
                    <Button onClick={() => transition.mutate({ to: "designing" })}>Start designing</Button>
                  )}
                  {order.stage === "approved_for_printing" && (
                    <Button onClick={() => transition.mutate({ to: "printing" })}>Send to printing</Button>
                  )}
                  {order.stage === "printing" && (
                    <Button onClick={() => transition.mutate({ to: "print_received" })}>Mark print received</Button>
                  )}
                  {order.stage === "print_received" && (
                    <Button onClick={() => transition.mutate({ to: "final_output" })}>Final output ready</Button>
                  )}
                  {order.stage === "final_output" && (
                    <Button onClick={() => transition.mutate({ to: "delivered" })}>Mark delivered</Button>
                  )}
                </>
              )}

              {role === "customer" && !canApprove && !canReceipt && (
                <p className="text-[12px] leading-relaxed text-ink-2">
                  {order.stage === "delivered"
                    ? "Confirm receipt once the album is in your hands."
                    : order.stage === "receipt_confirmed"
                      ? "This album is complete. Thank you."
                      : "Nothing needs your attention right now. We will notify you at the next step."}
                </p>
              )}

              {role === "designer" && (
                <p className="text-[12px] text-ink-2">
                  {canDesign
                    ? "Send the design from the design queue. The admin reviews every version first."
                    : ["proof_ready", "revision"].includes(order.stage)
                      ? "The design is with the admin or the customer. Watch the design queue for a return."
                      : "No design action is open on this order."}
                </p>
              )}

              {actionError && (
                <p className="w-full rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] font-medium text-temple" role="alert">
                  {actionError}
                </p>
              )}
            </div>
          </Panel>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[88px] lg:self-start">
          <Panel>
            <h2 className="font-display text-[18px]">Order details</h2>
            <dl className="mt-3 space-y-2.5 text-[12px]">
              {[
                ["Customer", order.customer.name],
                ["Studio", order.photographer.business],
                ["Package", order.packageName],
                ["Value", order.packagePrice ? inr(order.packagePrice) : "Settled with studio"],
                ["Photographs", String(order.photosSelected)],
                ["Designer", order.designer?.name ?? "Not assigned"],
                ["Printer", order.printer?.name ?? "Not assigned"],
                ["Due", order.dueAt ? dateLabel(order.dueAt) : "—"],
                ["Delivered", order.deliveredAt ? dateLabel(order.deliveredAt) : "—"],
                ["Receipt", order.receiptConfirmedAt ? dateLabel(order.receiptConfirmedAt) : "Not confirmed"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 border-b border-line pb-2 last:border-0">
                  <dt className="text-ink-3">{label}</dt>
                  <dd className="text-right font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel>
            <h2 className="font-display text-[18px]">The two golden rules</h2>
            <ul className="mt-2 space-y-2 text-[12px] leading-relaxed text-ink-2">
              <li>Printing never starts before the customer approves the proof.</li>
              <li>“Delivered” and “receipt confirmed” are separate. Only you can confirm receipt.</li>
            </ul>
          </Panel>
        </aside>
      </div>

      <Dialog
        open={revisionOpen}
        onOpenChange={setRevisionOpen}
        title="Request a revision"
        description="Be specific about the spreads that need work."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRevisionOpen(false)}>Cancel</Button>
            <Button
              loading={requestRevision.isPending}
              disabled={revisionNote.trim().length < 3}
              onClick={() => requestRevision.mutate()}
            >
              Send notes
            </Button>
          </>
        }
      >
        <Field label="What should change?" htmlFor="revision">
          <Textarea
            id="revision"
            value={revisionNote}
            onChange={(event) => setRevisionNote(event.target.value)}
            placeholder="Please lighten the second spread and swap the family group on page 8."
          />
        </Field>
      </Dialog>

      <Dialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title="Assign the album"
        description="Choose the designer who will build the proof. A printer can be recorded now or later."
        footer={
          <>
            <Button variant="ghost" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button loading={assign.isPending} onClick={() => assign.mutate()}>
              Save assignment
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Album designer" htmlFor="designer">
            <Select
              id="designer"
              value={designerId}
              onChange={(event) => setDesignerId(event.target.value)}
              disabled={partners.isLoading}
            >
              <option value="">Keep unassigned</option>
              {(partners.data?.designersLoad ?? []).map((designer) => (
                <option key={designer.id} value={designer.id}>
                  {designer.name} · {designer.activeLoad} active
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Print partner" htmlFor="printer">
            <Select id="printer" value={printerId} onChange={(event) => setPrinterId(event.target.value)}>
              <option value="">Not decided</option>
              {(partners.data?.printers ?? []).map((printer) => (
                <option key={printer.id} value={printer.id}>
                  {printer.name} · {printer.turnaround}
                </option>
              ))}
            </Select>
          </Field>
          {order.stage === "collecting" && designerId && (
            <p className="rounded-[10px] bg-marigold-soft px-3 py-2 text-[12px] text-ink-2">
              Assigning a designer moves the order to “Designer assigned”.
            </p>
          )}
        </div>
      </Dialog>
    </div>
  );
}
