import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AlbumOrderDto, SessionUser } from "@oviyam/shared";
import { ROLE_LABELS } from "@oviyam/shared";
import { get, patch } from "../lib/api";
import { useSession } from "../lib/session";
import { dateLabel } from "../lib/format";
import { Avatar, Button, Field, Input, Panel, useToast } from "../components/ui";
import { Kpi } from "../components/domain";

const descriptions: Partial<Record<SessionUser["role"], string>> = {
  customer:
    "The name and phone number studios see after you send a request. Your email is how you sign in, so it is not editable here.",
  designer:
    "Your account details, plus the state of the albums assigned to you and the next deadline you are working to.",
  delivery:
    "Your account details, plus the deliveries assigned to you, what is in transit and what is waiting on the customer.",
};

export function AccountProfile() {
  const { user, setUser } = useSession();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDesigner = user?.role === "designer";
  const isDelivery = user?.role === "delivery";

  const designerQueue = useQuery({
    queryKey: ["designer", "queue"],
    queryFn: () => get<AlbumOrderDto[]>("/designer/queue"),
    enabled: isDesigner,
  });
  const deliveryQueue = useQuery({
    queryKey: ["delivery", "queue"],
    queryFn: () => get<AlbumOrderDto[]>("/delivery/queue"),
    enabled: isDelivery,
  });
  useEffect(() => {
    setName(user?.name ?? "");
    setPhone(user?.phone ?? "");
  }, [user?.name, user?.phone]);

  if (!user) return null;

  const designerOrders = designerQueue.data ?? [];
  const deliveryOrders = deliveryQueue.data ?? [];
  const designerRevisions = designerOrders.filter((order) => order.stage === "revision").length;
  const designerAwaiting = designerOrders.filter((order) =>
    ["proof_ready", "design_ready"].includes(order.stage),
  ).length;
  const designerApproved = designerOrders.filter((order) =>
    ["approved", "approved_for_printing"].includes(order.stage),
  ).length;
  const nextDesignDue = designerOrders
    .filter((order) => order.dueAt && order.stage !== "receipt_confirmed")
    .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime())[0];

  const pickup = deliveryOrders.filter((order) => order.stage === "quality_check").length;
  const transit = deliveryOrders.filter((order) => order.stage === "shipping").length;
  const awaitingReceipt = deliveryOrders.filter((order) => order.stage === "delivered").length;
  const confirmed = deliveryOrders.filter((order) => order.stage === "receipt_confirmed").length;
  const nextDrop = deliveryOrders
    .filter((order) => order.dueAt && !["receipt_confirmed", "delivered"].includes(order.stage))
    .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime())[0];

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await patch<{ user: SessionUser }>("/auth/me", { name, phone });
      setUser(data.user);
      toast.push({ title: "Profile saved", body: "Your details are up to date." });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your profile");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1000px] space-y-6">
      <Panel className="overflow-hidden p-0">
        <div
          className="relative h-24 bg-[linear-gradient(115deg,var(--color-primary-deep),var(--color-primary)_55%,var(--color-leaf))]"
          aria-hidden
        >
          <div className="absolute inset-0 bg-[radial-gradient(70%_120%_at_15%_0%,color-mix(in_srgb,var(--color-surface)_18%,transparent),transparent_70%)]" />
        </div>
        <div className="relative px-5 pb-5 sm:px-6">
          <Avatar
            name={user.name}
            className="absolute -top-10 left-5 z-10 h-20 w-20 border-4 border-surface text-[24px] shadow-lift sm:left-6"
          />
          <div className="flex flex-wrap items-end justify-between gap-4 pt-12">
            <div className="pb-1">
              <h1 className="text-[28px] leading-tight sm:text-[32px]">{user.name}</h1>
              <p className="mt-0.5 text-[12px] text-ink-2">
                {ROLE_LABELS[user.role]} · Salem pilot
              </p>
            </div>
            <span className="mb-1 max-w-full truncate rounded-full border border-line bg-paper px-3 py-1 text-[11px] text-ink-2">
              {user.email}
            </span>
          </div>
          <p className="mt-4 max-w-[70ch] text-[13px] leading-relaxed text-ink-2">
            {descriptions[user.role] ?? "Your account details."}
          </p>
        </div>
      </Panel>

      {isDesigner && (
        <Panel>
          <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-4">
            <Kpi label="Assigned albums" value={designerQueue.isLoading ? "—" : designerOrders.length} />
            <Kpi
              label="Revisions"
              value={designerRevisions}
              note={designerRevisions ? "Needs your attention" : "None open"}
            />
            <Kpi label="Awaiting review" value={designerAwaiting} note="With the customer" />
            <Kpi label="Approved" value={designerApproved} note="Ready for print" />
          </div>
          {nextDesignDue ? (
            <p className="mt-4 border-t border-line pt-3 text-[12px] text-ink-2">
              Next deadline: <span className="font-semibold text-ink">{nextDesignDue.code}</span> ·{" "}
              {dateLabel(nextDesignDue.dueAt)} · {nextDesignDue.customer.name}
            </p>
          ) : null}
        </Panel>
      )}

      {isDelivery && (
        <Panel>
          <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-4">
            <Kpi label="Pickup pending" value={pickup} note="Quality check passed" />
            <Kpi label="In transit" value={transit} />
            <Kpi label="Awaiting receipt" value={awaitingReceipt} note="With the customer" />
            <Kpi label="Confirmed" value={confirmed} note="Receipt confirmed" />
          </div>
          {nextDrop ? (
            <p className="mt-4 border-t border-line pt-3 text-[12px] text-ink-2">
              Next handover: <span className="font-semibold text-ink">{nextDrop.code}</span> ·{" "}
              {dateLabel(nextDrop.dueAt)} · {nextDrop.customer.name}
              {nextDrop.trackingCode ? ` · ${nextDrop.trackingCode}` : ""}
            </p>
          ) : null}
        </Panel>
      )}

      <Panel className="p-5 sm:p-6">
        <h2 className="font-display text-[20px]">Account details</h2>
        <p className="mt-0.5 text-[12px] text-ink-2">
          {user.role === "customer"
            ? "Keep your name and phone current so a studio can reach you about a shoot."
            : "Keep your contact details current for coordination on active work."}
        </p>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={save}>
          <Field label="Full name" htmlFor="name">
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              minLength={2}
              maxLength={80}
              required
            />
          </Field>

          <Field label="Email" htmlFor="email" hint="Used to sign in.">
            <Input id="email" value={user.email} readOnly disabled />
          </Field>

          <Field
            label="Phone"
            htmlFor="phone"
            className="sm:col-span-2"
            hint={
              user.role === "customer"
                ? "Shared with a studio only after you send a request."
                : "Used by admin and the studio for coordination on active work."
            }
          >
            <Input
              id="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              autoComplete="tel"
              maxLength={20}
            />
          </Field>

          {error ? (
            <p className="text-[12px] font-medium text-temple" role="alert">
              {error}
            </p>
          ) : null}

          <div className="pt-1 sm:col-span-2">
            <Button type="submit" loading={busy}>
              Save changes
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
