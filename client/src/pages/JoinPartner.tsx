import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CITIES,
  PARTNER_ADDRESS_LABELS,
  PARTNER_KINDS,
  PARTNER_KIND_LABELS,
  PARTNER_SERVICES,
  PARTNER_VEHICLES,
  type PartnerDetailDto,
  type PartnerKind,
} from "@oviyam/shared";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { get, post } from "../lib/api";
import { cn } from "../lib/cn";
import { useSession } from "../lib/session";
import {
  Button,
  ButtonLink,
  Dialog,
  Field,
  Input,
  Panel,
  RequirementBadge,
  Select,
  Textarea,
  useToast,
} from "../components/ui";

const blank = {
  kind: "" as PartnerKind | "",
  business: "",
  address: "",
  city: "Salem",
  areas: "Salem",
  experience: "3",
  phone: "",
  contactEmail: "",
  services: [] as string[],
  turnaroundDays: "6",
  vehicles: [] as string[],
  deliveriesPerDay: "4",
  notes: "",
  termsAccepted: false,
};

const STEPS = ["Business", "Work", "Review"];

const terms: Record<PartnerKind, { title: string; body: string }[]> = {
  printer: [
    { title: "True details.", body: "The workshop address, contact details and capacity you give are true. The workshop is the place you print." },
    { title: "Admin verification.", body: "Oviyam checks every detail before your partner account goes live. Oviyam can ask for changes or remove the account." },
    { title: "Quality and dates.", body: "Every album matches the proof the customer approved. You keep the turnaround you promise, and you tell Oviyam early if a date is at risk." },
    { title: "Care of the album.", body: "Albums are packed dry and flat. You report any damage to Oviyam before the album leaves the workshop." },
    { title: "Messages and data.", body: "Keep talk with Oviyam inside the partner workspace. Do not copy customer details or photographs without permission." },
    { title: "Your account.", body: "You are responsible for your login. Tell Oviyam at once if someone else gets into it." },
  ],
  delivery: [
    { title: "True details.", body: "The base address, contact details, vehicle and daily capacity you give are true. The base is where albums are collected." },
    { title: "Admin verification.", body: "Oviyam checks every detail before your partner account goes live. Oviyam can ask for changes or remove the account." },
    { title: "Pickup and delivery.", body: "Collect and deliver inside the agreed window. Tell Oviyam early if a route or a time is at risk." },
    { title: "Care of the album.", body: "Carry an album dry and flat. Add a photo as delivery proof at the handover, and report damage at once." },
    { title: "Messages and data.", body: "Keep talk with Oviyam inside the partner workspace. Do not pass customer addresses or phone numbers to anyone else." },
    { title: "Your account.", body: "You are responsible for your login. Tell Oviyam at once if someone else gets into it." },
  ],
};

export function JoinPartner() {
  const { user, loading, refresh } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);

  const isPartner = user?.role === "printer" || user?.role === "delivery";
  const existing = useQuery({
    queryKey: ["partner", "me"],
    queryFn: () => get<PartnerDetailDto>("/partners/me"),
    enabled: Boolean(user && isPartner),
    retry: false,
  });

  const rejected = existing.data?.status === "rejected" ? existing.data : null;
  const prefilled = useRef(false);
  useEffect(() => {
    if (!rejected || prefilled.current) return;
    prefilled.current = true;
    setForm({
      kind: rejected.kind,
      business: rejected.business,
      address: rejected.address,
      city: rejected.city,
      areas: rejected.areas.join(", "),
      experience: String(rejected.experience),
      phone: rejected.phone ?? "",
      contactEmail: rejected.contactEmail ?? "",
      services: [...rejected.services],
      turnaroundDays: String(rejected.turnaroundDays ?? 6),
      vehicles: [...rejected.vehicles],
      deliveriesPerDay: String(rejected.deliveriesPerDay ?? 4),
      notes: rejected.notes ?? "",
      termsAccepted: false,
    });
  }, [rejected]);

  const submit = useMutation({
    mutationFn: () =>
      post<PartnerDetailDto>("/partners/apply", {
        kind: form.kind,
        business: form.business,
        address: form.address,
        city: form.city,
        areas: form.areas.split(",").map((area) => area.trim()).filter(Boolean),
        experience: Number(form.experience),
        phone: form.phone,
        contactEmail: form.contactEmail || undefined,
        services: form.services,
        turnaroundDays: form.kind === "printer" ? Number(form.turnaroundDays) : undefined,
        vehicles: form.vehicles,
        deliveriesPerDay: form.kind === "delivery" ? Number(form.deliveriesPerDay) : undefined,
        notes: form.notes || undefined,
        acceptedTerms: form.termsAccepted,
      }),
    onSuccess: async (partner) => {
      await refresh();
      toast.push(
        rejected
          ? { title: "Application resubmitted", body: `${partner.business} is back in the admin verification queue.` }
          : { title: "Application submitted", body: `${partner.business} is now waiting for admin verification.` },
      );
      navigate("/partner", { replace: true });
    },
    onError: (mutationError: unknown) => {
      setError(mutationError instanceof Error ? mutationError.message : "Could not submit the application");
    },
  });

  if (loading) return null;

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-[560px] px-5 py-16 sm:px-8">
        <Panel>
          <h1 className="text-[30px] leading-tight">Print or deliver with Oviyam</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
            Sign in or create an account first. Your application is attached to that account, and
            verification usually takes one working day.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <ButtonLink to="/login">Sign in</ButtonLink>
            <ButtonLink to="/register" variant="secondary">Create an account</ButtonLink>
          </div>
        </Panel>
        <p className="mt-4 text-center text-[12px] text-ink-2">
          <Link to="/" className="link">Back to discovery</Link>
        </p>
      </div>
    );
  }

  if (isPartner && existing.data && existing.data.status !== "rejected") {
    return (
      <div className="mx-auto w-full max-w-[560px] px-5 py-16 sm:px-8">
        <Panel>
          <h1 className="text-[28px]">You already have a partner application</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
            {existing.data.business} is currently{" "}
            <span className="font-semibold">
              {existing.data.status === "verified" ? "verified" : existing.data.status}
            </span>
            . Check your status on the partner page.
          </p>
          <div className="mt-5">
            <ButtonLink to="/partner">Open partner page</ButtonLink>
          </div>
        </Panel>
      </div>
    );
  }

  const kind = form.kind;
  const stepOneValid =
    kind !== "" &&
    form.business.trim().length > 1 &&
    form.address.trim().length > 7 &&
    form.city.trim().length > 1 &&
    form.areas.trim().length > 1 &&
    Number(form.experience) >= 0 &&
    form.phone.trim().length >= 6;

  function toggle(key: "services" | "vehicles", value: string) {
    setForm((current) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((item) => item !== value)
        : [...current[key], value],
    }));
  }

  function next() {
    if (step === 0 && !stepOneValid) {
      setError(
        "Choose printer or delivery, then add a business name, the full address, a city, an area, your experience and a phone number.",
      );
      return;
    }
    if (step === 1) {
      if (kind === "printer" && (form.services.length === 0 || Number(form.turnaroundDays) < 1)) {
        setError("Choose at least one print service and the days you need for one album.");
        return;
      }
      if (kind === "delivery" && (form.vehicles.length === 0 || Number(form.deliveriesPerDay) < 1)) {
        setError("Choose how you move an album and the deliveries you can make in a day.");
        return;
      }
    }
    setError(null);
    setStep((value) => Math.min(2, value + 1));
  }

  const labelsOf = (items: readonly { key: string; label: string }[], keys: string[]) =>
    keys.map((key) => items.find((item) => item.key === key)?.label ?? key).join(", ");

  const review: [string, string][] = [
    ["Partner type", kind ? PARTNER_KIND_LABELS[kind] : "—"],
    ["Business", form.business],
    [kind ? PARTNER_ADDRESS_LABELS[kind] : "Work address", form.address],
    ["City", form.city],
    ["Areas covered", form.areas],
    ["Experience", `${form.experience} years`],
    ["Phone", form.phone],
    ["Contact email", form.contactEmail || user.email],
    [
      kind === "delivery" ? "How you deliver" : "Print services",
      kind === "delivery" ? labelsOf(PARTNER_VEHICLES, form.vehicles) : labelsOf(PARTNER_SERVICES, form.services),
    ],
    kind === "delivery"
      ? ["Per day", `${form.deliveriesPerDay} deliveries`]
      : ["Turnaround", `${form.turnaroundDays} days for one album`],
  ];

  return (
    <div className="mx-auto w-full max-w-[860px] px-5 py-10 sm:px-8 sm:py-14">
      <p className="text-[12px] font-medium text-marigold-deep">
        {rejected ? "Application update" : "Partner application"}
      </p>
      <h1 className="mt-1 text-[34px] leading-tight sm:text-[40px]">
        {rejected ? "Correct your details and resubmit" : "Print or deliver for Oviyam"}
      </h1>
      <p className="mt-2 max-w-[58ch] text-[13px] leading-relaxed text-ink-2">
        {rejected
          ? "Your last application needs changes before it can go live. Correct the details below and resubmit. The application goes back to the admin verification queue."
          : "An administrator checks every detail before your partner account goes live. Nothing is published or assigned to you automatically."}
      </p>
      <p className="mt-2 text-[12px] text-ink-3">Required fields must be filled. Optional fields can stay empty.</p>
      {rejected?.reviewNote && (
        <p
          className="mt-3 rounded-[10px] border border-temple/30 bg-temple-soft px-3 py-2.5 text-[12px] leading-relaxed text-temple"
          role="note"
        >
          <span className="font-semibold">Admin note: </span>
          {rejected.reviewNote}
        </p>
      )}

      <ol className="mt-7 flex items-center gap-3 text-[11px] font-semibold">
        {STEPS.map((label, index) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full border text-[10px]",
                index < step && "border-leaf bg-leaf text-paper",
                index === step && "border-primary bg-primary text-on-primary",
                index > step && "border-line-strong text-ink-3",
              )}
            >
              {index < step ? <Check className="h-3 w-3" /> : index + 1}
            </span>
            <span className={index === step ? "text-ink" : "text-ink-3"}>{label}</span>
            {index < 2 && <span className="ml-1 h-px w-6 bg-line-strong" aria-hidden />}
          </li>
        ))}
      </ol>

      <Panel className="mt-5">
        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className="sm:col-span-2">
              <legend className="text-[13px] font-semibold text-ink">
                What do you do? <RequirementBadge kind="required" />
              </legend>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-3">
                An album printer makes the album. A delivery partner collects it and hands it to the
                customer. A rejected application keeps its type.
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {PARTNER_KINDS.map((option) => {
                  const active = kind === option;
                  return (
                    <label
                      key={option}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-[12px] border px-3.5 py-3 transition-colors",
                        active ? "border-primary bg-primary/5" : "border-line bg-surface hover:border-ink-3",
                        Boolean(rejected) && "cursor-not-allowed opacity-70",
                      )}
                    >
                      <input
                        type="radio"
                        name="partnerKind"
                        value={option}
                        checked={active}
                        disabled={Boolean(rejected)}
                        onChange={() => setForm({ ...form, kind: option, services: [], vehicles: [] })}
                        className="mt-0.5 h-4 w-4 accent-ink"
                      />
                      <span>
                        <span className="block text-[13px] font-semibold text-ink">
                          {PARTNER_KIND_LABELS[option]}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-3">
                          {option === "printer"
                            ? "Print, bind and pack albums in a workshop."
                            : "Move albums from the printer to the customer."}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <Field label="Business name" htmlFor="business" className="sm:col-span-2" requirement="required">
              <Input
                id="business"
                value={form.business}
                onChange={(event) => setForm({ ...form, business: event.target.value })}
                placeholder={kind === "delivery" ? "e.g. Arun Express" : "e.g. Sivakasi Print Works"}
              />
            </Field>

            <Field
              label={kind ? PARTNER_ADDRESS_LABELS[kind] : "Work address"}
              htmlFor="address"
              className="sm:col-span-2"
              requirement="required"
              hint="An administrator checks this before your account goes live."
            >
              <Input
                id="address"
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
                placeholder="Door number, street, area, city, PIN"
                required
              />
            </Field>

            <Field label="Base city" htmlFor="city" requirement="required">
              <Select id="city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })}>
                {CITIES.map((city) => <option key={city}>{city}</option>)}
              </Select>
            </Field>

            <Field label="Areas covered" htmlFor="areas" hint="Separate with commas." requirement="required">
              <Input
                id="areas"
                value={form.areas}
                onChange={(event) => setForm({ ...form, areas: event.target.value })}
                placeholder="Salem, Yercaud"
              />
            </Field>

            <Field label="Years in business" htmlFor="experience" requirement="required">
              <Input
                id="experience"
                type="number"
                min={0}
                max={60}
                value={form.experience}
                onChange={(event) => setForm({ ...form, experience: event.target.value })}
              />
            </Field>

            <Field
              label="Phone"
              htmlFor="phone"
              hint="The admin calls this number."
              requirement="required"
            >
              <Input
                id="phone"
                inputMode="tel"
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                placeholder="98765 43210"
              />
            </Field>

            <Field
              label="Contact email"
              htmlFor="contactEmail"
              hint="Optional. The account email is used if this is empty."
              requirement="optional"
            >
              <Input
                id="contactEmail"
                type="email"
                value={form.contactEmail}
                onChange={(event) => setForm({ ...form, contactEmail: event.target.value })}
                placeholder={user.email}
              />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            {kind === "delivery" ? (
              <>
                <fieldset>
                  <legend className="text-[13px] font-semibold text-ink">
                    How do you move an album? <RequirementBadge kind="required" />
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PARTNER_VEHICLES.map((option) => {
                      const active = form.vehicles.includes(option.key);
                      return (
                        <button
                          key={option.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggle("vehicles", option.key)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors",
                            active
                              ? "border-primary bg-primary text-on-primary"
                              : "border-line bg-surface text-ink-2 hover:border-ink-3",
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <Field label="Deliveries per day" htmlFor="deliveriesPerDay" requirement="required">
                  <Input
                    id="deliveriesPerDay"
                    type="number"
                    min={1}
                    max={50}
                    value={form.deliveriesPerDay}
                    onChange={(event) => setForm({ ...form, deliveriesPerDay: event.target.value })}
                  />
                </Field>
              </>
            ) : (
              <>
                <fieldset>
                  <legend className="text-[13px] font-semibold text-ink">
                    Which print services do you offer? <RequirementBadge kind="required" />
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PARTNER_SERVICES.map((option) => {
                      const active = form.services.includes(option.key);
                      return (
                        <button
                          key={option.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggle("services", option.key)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors",
                            active
                              ? "border-primary bg-primary text-on-primary"
                              : "border-line bg-surface text-ink-2 hover:border-ink-3",
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <Field
                  label="Days needed for one album"
                  htmlFor="turnaroundDays"
                  hint="From the approved proof to the packed box."
                  requirement="required"
                >
                  <Input
                    id="turnaroundDays"
                    type="number"
                    min={1}
                    max={30}
                    value={form.turnaroundDays}
                    onChange={(event) => setForm({ ...form, turnaroundDays: event.target.value })}
                  />
                </Field>
              </>
            )}

            <Field
              label="Notes for the admin"
              htmlFor="notes"
              hint="Optional. Anything the admin should know: machines, routes, busy days."
              requirement="optional"
            >
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                placeholder="Two presses and in-house binding. Closed on Sundays."
              />
            </Field>

            <div className="rounded-[14px] border border-dashed border-line-strong bg-paper/60 p-4">
              <p className="text-[13px] font-semibold text-ink">Photos and pages are not needed here</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-3">
                Oviyam checks your address and capacity first. Every album job is shared with you
                separately, after an administrator confirms the customer proof.
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="font-display text-[22px]">Review your application</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
              {review.map(([label, value]) => (
                <div key={label} className="border-t border-line pt-2">
                  <dt className="text-[11px] text-ink-3">{label}</dt>
                  <dd className="mt-0.5 font-medium text-ink">{value || "—"}</dd>
                </div>
              ))}
            </dl>
            {form.notes && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-[11px] text-ink-3">Notes for the admin</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{form.notes}</p>
              </div>
            )}
            <p className="mt-4 rounded-[10px] bg-marigold-soft px-3 py-2.5 text-[12px] leading-relaxed text-ink-2">
              {rejected ? (
                <>
                  Submitting puts your application back in the{" "}
                  <strong className="font-semibold">admin verification queue</strong>. Nothing is assigned to
                  you until an administrator approves it.
                </>
              ) : (
                <>
                  Submitting creates a <strong className="font-semibold">pending</strong> partner application.
                  Nothing is assigned to you until an administrator verifies it.
                </>
              )}
            </p>
            <div className="mt-4 rounded-[12px] border border-line bg-paper/60 p-4">
              <div className="flex items-start gap-2.5">
                <input
                  id="terms"
                  type="checkbox"
                  checked={form.termsAccepted}
                  onChange={(event) => setForm({ ...form, termsAccepted: event.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-ink"
                  aria-describedby="terms-help"
                />
                <div>
                  <label htmlFor="terms" className="text-[13px] font-semibold text-ink">
                    I accept the Oviyam partner terms
                    <RequirementBadge kind="required" />
                  </label>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-3">
                    <span id="terms-help">Tick this to submit.</span>{" "}
                    <button type="button" onClick={() => setTermsOpen(true)} className="link font-semibold">
                      Read the terms
                    </button>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] font-medium text-temple" role="alert">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => (step === 0 ? navigate("/") : setStep((value) => value - 1))}
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {step === 0 ? "Cancel" : "Back"}
          </Button>
          {step < 2 ? (
            <Button type="button" onClick={next}>
              Continue <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              type="button"
              loading={submit.isPending}
              disabled={!form.termsAccepted || !kind}
              onClick={() => {
                setError(null);
                submit.mutate();
              }}
            >
              {rejected ? "Resubmit application" : "Submit application"}
            </Button>
          )}
        </div>
      </Panel>

      <Dialog
        open={termsOpen}
        onOpenChange={setTermsOpen}
        title="Oviyam partner terms"
        description={
          kind === "delivery"
            ? "These terms apply to a delivery partner who moves Oviyam albums."
            : "These terms apply to an album printer who makes Oviyam albums."
        }
        footer={<Button onClick={() => setTermsOpen(false)}>Close</Button>}
      >
        <ol className="list-decimal space-y-2.5 pl-5 text-[13px] leading-relaxed text-ink-2">
          {(kind ? terms[kind] : terms.printer).map((item) => (
            <li key={item.title}>
              <span className="font-semibold text-ink">{item.title}</span> {item.body}
            </li>
          ))}
        </ol>
      </Dialog>
    </div>
  );
}
