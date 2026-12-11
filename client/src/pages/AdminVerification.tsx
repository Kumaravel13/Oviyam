import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PARTNER_ADDRESS_LABELS,
  PARTNER_CHECKS,
  PARTNER_KIND_LABELS,
  PARTNER_SERVICES,
  PARTNER_VEHICLES,
  VERIFICATION_CHECKS,
  VERIFICATION_CHECK_KEYS,
  WORKSPACE_ADDRESS_LABELS,
  WORKSPACE_TYPE_LABELS,
  type PartnerApplicationDto,
  type PartnerKind,
  type ProfileRequestDto,
  type VerificationDto,
} from "@oviyam/shared";
import { Check, ShieldCheck, X } from "lucide-react";
import { get, post } from "../lib/api";
import { dateLabel } from "../lib/format";
import { cn } from "../lib/cn";
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  Panel,
  Skeleton,
  Textarea,
  useToast,
} from "../components/ui";
import { PhotoFrame, StatusPill } from "../components/domain";

const labelsOf = (items: readonly { key: string; label: string }[], keys: string[]) =>
  keys.map((key) => items.find((item) => item.key === key)?.label ?? key).join(", ");

export function AdminVerification() {
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("tab");
  const tab = tabParam === "updates" ? "updates" : tabParam === "partners" ? "partners" : "studios";
  const queryClient = useQueryClient();
  const toast = useToast();

  const [rejectTarget, setRejectTarget] = useState<
    { kind: "studio" | "request" | "partner"; id: string; name: string } | null
  >(null);
  const [reason, setReason] = useState("");
  // Nothing is published until every detail below is ticked. The server checks the same
  // list, so the approval cannot be sent with a partial confirmation.
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  const studios = useQuery({
    queryKey: ["admin", "verifications"],
    queryFn: () => get<VerificationDto[]>("/admin/verifications"),
  });
  const updates = useQuery({
    queryKey: ["admin", "profile-requests"],
    queryFn: () => get<ProfileRequestDto[]>("/admin/profile-requests"),
  });
  const partnerApplications = useQuery({
    queryKey: ["admin", "partner-applications"],
    queryFn: () => get<PartnerApplicationDto[]>("/admin/partner-applications"),
  });

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
  }

  const approveStudio = useMutation({
    mutationFn: (input: { id: string; checks: string[] }) =>
      post(`/admin/verifications/${input.id}/approve`, { checks: input.checks }),
    onSuccess: () => {
      refresh();
      toast.push({ title: "Studio verified", body: "The profile is now live in discovery." });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not verify", body: error instanceof Error ? error.message : undefined }),
  });

  const approvePartner = useMutation({
    mutationFn: (input: { id: string; checks: string[] }) =>
      post(`/admin/partner-applications/${input.id}/approve`, { checks: input.checks }),
    onSuccess: () => {
      refresh();
      toast.push({ title: "Partner verified", body: "Oviyam can now place work with this partner." });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not verify", body: error instanceof Error ? error.message : undefined }),
  });

  const reject = useMutation({
    mutationFn: () => {
      if (!rejectTarget) return Promise.resolve();
      if (rejectTarget.kind === "studio") {
        return post(`/admin/verifications/${rejectTarget.id}/reject`, { reason });
      }
      return rejectTarget.kind === "partner"
        ? post(`/admin/partner-applications/${rejectTarget.id}/reject`, { reason })
        : post(`/admin/profile-requests/${rejectTarget.id}/reject`, { reason });
    },
    onSuccess: () => {
      refresh();
      setRejectTarget(null);
      setReason("");
      toast.push({ title: "Decision recorded", body: "The applicant can see the reason." });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not reject", body: error instanceof Error ? error.message : undefined }),
  });

  const publish = useMutation({
    mutationFn: (id: string) => post(`/admin/profile-requests/${id}/publish`),
    onSuccess: () => {
      refresh();
      toast.push({ title: "Changes published", body: "The public profile is updated." });
    },
    onError: (error: unknown) =>
      toast.push({ tone: "error", title: "Could not publish", body: error instanceof Error ? error.message : undefined }),
  });

  const loading =
    tab === "studios" ? studios.isLoading : tab === "partners" ? partnerApplications.isLoading : updates.isLoading;

  function checksFor(id: string) {
    return VERIFICATION_CHECK_KEYS.filter((key) => checks[`${id}:${key}`]);
  }

  function partnerChecksFor(id: string, kind: PartnerKind) {
    return PARTNER_CHECKS[kind]
      .filter((check) => checks[`${id}:${check.key}`])
      .map((check) => check.key);
  }

  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <h1 className="text-[32px] leading-tight sm:text-[38px]">Verification</h1>
      <p className="mt-1.5 text-[13px] text-ink-2">
        Publish nothing by default. Read every detail, tick each check, then approve. A studio needs a
        reachable address, real portfolio and true album capability. A partner needs a reachable address,
        working equipment and honest capacity.
      </p>

      <div className="mt-5 flex gap-1 border-b border-line">
        {[
          { key: "studios", label: `New studios${studios.data?.length ? ` (${studios.data.length})` : ""}` },
          { key: "partners", label: `Partners${partnerApplications.data?.length ? ` (${partnerApplications.data.length})` : ""}` },
          { key: "updates", label: `Profile changes${updates.data?.length ? ` (${updates.data.length})` : ""}` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setParams(item.key === "studios" ? {} : { tab: item.key }, { replace: true })}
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
        <div className="mt-6 space-y-4">
          <Skeleton className="h-56 w-full rounded-[14px]" />
          <Skeleton className="h-56 w-full rounded-[14px]" />
        </div>
      ) : tab === "studios" ? (
        <div className="mt-6 space-y-4">
          {(studios.data ?? []).length === 0 && (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title="No studios waiting"
              body="New applications will appear here with portfolio, references and album capability."
            />
          )}
          {(studios.data ?? []).map((studio) => (
            <Panel key={studio.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-[22px] leading-tight">{studio.business}</h2>
                  <p className="mt-1 text-[12px] text-ink-2">
                    {studio.name} · {studio.city} · {studio.experience} · submitted {dateLabel(studio.submittedAt)}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1.5">
                    {studio.categories.map((category) => (
                      <span key={category} className="rounded-full bg-paper-deep px-2.5 py-1 text-[10px] font-medium text-ink-2">
                        {category}
                      </span>
                    ))}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    loading={approveStudio.isPending && approveStudio.variables?.id === studio.id}
                    disabled={checksFor(studio.id).length < VERIFICATION_CHECK_KEYS.length}
                    onClick={() => approveStudio.mutate({ id: studio.id, checks: checksFor(studio.id) })}
                  >
                    <Check className="h-3.5 w-3.5" /> Approve & publish
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setRejectTarget({ kind: "studio", id: studio.id, name: studio.business });
                      setReason("");
                    }}
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>

              {studio.portfolio.length > 0 && (
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {studio.portfolio.slice(0, 6).map((item) => (
                    <PhotoFrame key={item.id} src={item.url} alt={item.alt ?? studio.business} ratio="1/1" />
                  ))}
                </div>
              )}

              <div className="mt-4 grid gap-4 border-t border-line pt-4 text-[12px] sm:grid-cols-2">
                <div>
                  <p className="text-[11px] text-ink-3">Introduction</p>
                  <p className="mt-1 leading-relaxed text-ink-2">{studio.bio}</p>
                </div>
                <div className="space-y-1.5">
                  <p>
                    <span className="text-ink-3">Works as · </span>
                    {WORKSPACE_TYPE_LABELS[studio.workspaceType] ?? studio.workspaceType}
                  </p>
                  <p><span className="text-ink-3">Email · </span>{studio.email || "—"}</p>
                  <p><span className="text-ink-3">Phone · </span>{studio.phone || "—"}</p>
                  <p>
                    <span className="text-ink-3">
                      {WORKSPACE_ADDRESS_LABELS[studio.workspaceType] ?? "Address"} ·{" "}
                    </span>
                    {studio.address || "—"}
                  </p>
                  <p><span className="text-ink-3">References · </span>{studio.references || "—"}</p>
                  <p><span className="text-ink-3">Previous work · </span>{studio.previousAlbums || "—"}</p>
                </div>
              </div>

              <div className="mt-4 rounded-[12px] border border-dashed border-line-strong bg-paper/60 p-4">
                <p className="text-[12px] font-semibold text-ink">Verify every detail</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">
                  Tick each item you checked. Approval stays locked until all five are done.
                </p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {VERIFICATION_CHECKS.map((check) => {
                    const key = `${studio.id}:${check.key}`;
                    return (
                      <li key={check.key}>
                        <label className="flex items-start gap-2 text-[12px] leading-relaxed text-ink-2">
                          <input
                            type="checkbox"
                            checked={Boolean(checks[key])}
                            onChange={(event) =>
                              setChecks((current) => ({ ...current, [key]: event.target.checked }))
                            }
                            className="mt-0.5 h-4 w-4 accent-ink"
                          />
                          {check.label}
                        </label>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-2 text-[11px] text-ink-3">
                  {checksFor(studio.id).length} of {VERIFICATION_CHECK_KEYS.length} checked
                </p>
              </div>
            </Panel>
          ))}
        </div>
      ) : tab === "partners" ? (
        <div className="mt-6 space-y-4">
          {(partnerApplications.data ?? []).length === 0 && (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title="No partner applications waiting"
              body="Album printers and delivery partners appear here after they apply."
            />
          )}
          {(partnerApplications.data ?? []).map((partner) => {
            const required = PARTNER_CHECKS[partner.kind];
            const ticked = partnerChecksFor(partner.id, partner.kind);
            return (
              <Panel key={partner.id}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-marigold-deep">
                      {PARTNER_KIND_LABELS[partner.kind]}
                    </p>
                    <h2 className="font-display text-[22px] leading-tight">{partner.business}</h2>
                    <p className="mt-1 text-[12px] text-ink-2">
                      {partner.name} · {partner.city} · {partner.experience} years · submitted{" "}
                      {partner.submittedAt ? dateLabel(partner.submittedAt) : "—"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      loading={approvePartner.isPending && approvePartner.variables?.id === partner.id}
                      disabled={ticked.length < required.length}
                      onClick={() => approvePartner.mutate({ id: partner.id, checks: ticked })}
                    >
                      <Check className="h-3.5 w-3.5" /> Approve partner
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setRejectTarget({ kind: "partner", id: partner.id, name: partner.business });
                        setReason("");
                      }}
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 border-t border-line pt-4 text-[12px] sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <p><span className="text-ink-3">Email · </span>{partner.email || "—"}</p>
                    <p><span className="text-ink-3">Phone · </span>{partner.phone || "—"}</p>
                    <p>
                      <span className="text-ink-3">{PARTNER_ADDRESS_LABELS[partner.kind]} · </span>
                      {partner.address || "—"}
                    </p>
                    <p><span className="text-ink-3">Areas · </span>{partner.areas.join(", ") || "—"}</p>
                  </div>
                  <div className="space-y-1.5">
                    <p>
                      <span className="text-ink-3">
                        {partner.kind === "delivery" ? "How they deliver · " : "Print services · "}
                      </span>
                      {partner.kind === "delivery"
                        ? labelsOf(PARTNER_VEHICLES, partner.vehicles) || "—"
                        : labelsOf(PARTNER_SERVICES, partner.services) || "—"}
                    </p>
                    <p>
                      <span className="text-ink-3">
                        {partner.kind === "delivery" ? "Per day · " : "Turnaround · "}
                      </span>
                      {partner.kind === "delivery"
                        ? `${partner.deliveriesPerDay ?? 0} deliveries`
                        : `${partner.turnaroundDays ?? 0} days`}
                    </p>
                    <p><span className="text-ink-3">Notes · </span>{partner.notes || "—"}</p>
                  </div>
                </div>

                <div className="mt-4 rounded-[12px] border border-dashed border-line-strong bg-paper/60 p-4">
                  <p className="text-[12px] font-semibold text-ink">Verify every detail</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">
                    Tick each item you checked. Approval stays locked until all {required.length} are done.
                  </p>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {required.map((check) => {
                      const key = `${partner.id}:${check.key}`;
                      return (
                        <li key={check.key}>
                          <label className="flex items-start gap-2 text-[12px] leading-relaxed text-ink-2">
                            <input
                              type="checkbox"
                              checked={Boolean(checks[key])}
                              onChange={(event) =>
                                setChecks((current) => ({ ...current, [key]: event.target.checked }))
                              }
                              className="mt-0.5 h-4 w-4 accent-ink"
                            />
                            {check.label}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-2 text-[11px] text-ink-3">
                    {ticked.length} of {required.length} checked
                  </p>
                </div>
              </Panel>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {(updates.data ?? []).length === 0 && (
            <EmptyState
              title="No profile changes waiting"
              body="When a photographer edits identity fields or album capability, the field-by-field diff appears here."
            />
          )}
          {(updates.data ?? []).map((request) => (
            <Panel key={request.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px] leading-tight">{request.name}</h2>
                  <p className="mt-0.5 text-[12px] text-ink-2">
                    {request.business} · submitted {dateLabel(request.submittedAt)} · {request.changedFields.length} field(s)
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" loading={publish.isPending && publish.variables === request.id} onClick={() => publish.mutate(request.id)}>
                    Publish changes
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setRejectTarget({ kind: "request", id: request.id, name: request.name });
                      setReason("");
                    }}
                  >
                    Reject
                  </Button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto rounded-[10px] border border-line">
                <table className="w-full min-w-[520px] text-left text-[12px]">
                  <thead className="bg-paper">
                    <tr>
                      <th className="table-head px-3 py-2">Field</th>
                      <th className="table-head px-3 py-2">Current</th>
                      <th className="table-head px-3 py-2">Proposed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {request.changedFields.map((change) => (
                      <tr key={change.field}>
                        <td className="table-cell px-3 font-medium text-ink">{change.label}</td>
                        <td className="table-cell px-3 text-ink-2">{change.from}</td>
                        <td className="table-cell px-3 font-medium text-ink">{change.to}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] text-ink-3">
                Nothing on the public profile changes until you publish.
              </p>
            </Panel>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title="Record a rejection reason"
        description="The reason is stored on the application and shown to the applicant."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              loading={reject.isPending}
              disabled={reason.trim().length < 4}
              onClick={() => reject.mutate()}
            >
              Reject application
            </Button>
          </>
        }
      >
        <Field label="Reason" htmlFor="reject-reason" hint={`For ${rejectTarget?.name ?? "this profile"}.`}>
          <Textarea
            id="reject-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Add two more portfolio images and a reference before resubmitting."
          />
        </Field>
      </Dialog>
    </div>
  );
}
