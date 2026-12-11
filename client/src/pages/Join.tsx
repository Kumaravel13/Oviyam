import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CATEGORIES,
  CITIES,
  WORKSPACE_ADDRESS_LABELS,
  WORKSPACE_TYPE_LABELS,
  WORKSPACE_TYPES,
  type MyStudioDetail,
  type WorkspaceType,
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
  business: "",
  workspaceType: "" as WorkspaceType | "",
  city: "Salem",
  areas: "Salem",
  categories: [] as string[],
  experience: "5",
  startingPrice: "20000",
  contactEmail: "",
  phone: "",
  address: "",
  bio: "",
  references: "",
  previousAlbums: "",
  albumEnabled: true,
  canDesign: true,
  canPrint: false,
  suggestionName: "",
  suggestionNote: "",
  termsAccepted: false,
};

export function Join() {
  const { user, loading, refresh } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);

  const existing = useQuery({
    queryKey: ["photographer", "me"],
    queryFn: () => get<MyStudioDetail>("/photographers/me"),
    enabled: Boolean(user && user.role === "photographer"),
    retry: false,
  });

  // A rejected studio corrects its details here and resubmits. Start from the last
  // application, with the admin note in view, so nothing has to be retyped.
  const rejected = existing.data?.status === "rejected" ? existing.data : null;
  const prefilled = useRef(false);
  useEffect(() => {
    if (!rejected || prefilled.current) return;
    prefilled.current = true;
    setForm({
      business: rejected.business,
      workspaceType: rejected.workspaceType,
      city: rejected.city,
      areas: rejected.areas.join(", "),
      categories: [...rejected.categories],
      experience: String(Number.parseInt(rejected.experience, 10) || 0),
      startingPrice: String(rejected.startingPrice),
      contactEmail: rejected.contactEmail ?? "",
      phone: rejected.phone ?? "",
      address: rejected.address ?? "",
      bio: rejected.bio,
      references: rejected.references ?? "",
      previousAlbums: rejected.previousAlbums ?? "",
      albumEnabled: rejected.album.enabled,
      canDesign: rejected.album.canDesign,
      canPrint: rejected.album.canPrint,
      suggestionName: "",
      suggestionNote: "",
      termsAccepted: false,
    });
  }, [rejected]);

  const submit = useMutation({
    mutationFn: () =>
      post<MyStudioDetail>("/photographers/apply", {
        business: form.business,
        workspaceType: form.workspaceType,
        city: form.city,
        areas: form.areas.split(",").map((area) => area.trim()).filter(Boolean),
        categories: form.categories,
        experience: Number(form.experience),
        startingPrice: Number(form.startingPrice),
        contactEmail: form.contactEmail || undefined,
        phone: form.phone || undefined,
        address: form.address,
        acceptedTerms: form.termsAccepted,
        bio: form.bio,
        references: form.references || undefined,
        previousAlbums: form.previousAlbums || undefined,
        album: {
          enabled: form.albumEnabled,
          canDesign: form.albumEnabled && form.canDesign,
          canPrint: form.albumEnabled && form.canPrint,
        },
        locationSuggestions: form.suggestionName.trim()
          ? [
              {
                name: form.suggestionName.trim(),
                note: form.suggestionNote.trim() || undefined,
              },
            ]
          : [],
      }),
    onSuccess: async (profile) => {
      await refresh();
      toast.push(
        rejected
          ? { title: "Application resubmitted", body: `${profile.business} is back in the admin verification queue.` }
          : { title: "Application submitted", body: `${profile.business} is now waiting for admin verification.` },
      );
      navigate("/studio", { replace: true });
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
          <h1 className="text-[30px] leading-tight">Apply to join Oviyam</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
            Sign in or create an account first. Your studio application is attached to that account, and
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

  if (user.role === "photographer" && existing.data && existing.data.status !== "rejected") {
    return (
      <div className="mx-auto w-full max-w-[560px] px-5 py-16 sm:px-8">
        <Panel>
          <h1 className="text-[28px]">You already have a studio profile</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
            {existing.data.business} is currently{" "}
            <span className="font-semibold">{existing.data.status === "verified" ? "live and verified" : existing.data.status}</span>.
            Manage packages, portfolio and profile changes from the studio workspace.
          </p>
          <div className="mt-5">
            <ButtonLink to="/studio">Open studio</ButtonLink>
          </div>
        </Panel>
      </div>
    );
  }

  const stepOneValid =
    form.business.trim().length > 1 &&
    form.workspaceType !== "" &&
    form.address.trim().length > 7 &&
    form.city.trim().length > 1 &&
    form.areas.trim().length > 1 &&
    form.categories.length > 0 &&
    Number(form.startingPrice) >= 0;

  function next() {
    if (step === 0 && !stepOneValid) {
      setError(
        "Add a studio name, choose studio or freelance, give the full address, and add a city, service area, category and starting price.",
      );
      return;
    }
    if (step === 1 && form.bio.trim().length < 30) {
      setError("Write at least 30 characters in the introduction before you continue.");
      return;
    }
    setError(null);
    setStep((value) => Math.min(2, value + 1));
  }

  return (
    <div className="mx-auto w-full max-w-[860px] px-5 py-10 sm:px-8 sm:py-14">
      <p className="text-[12px] font-medium text-marigold-deep">
        {rejected ? "Application update" : "Studio application"}
      </p>
      <h1 className="mt-1 text-[34px] leading-tight sm:text-[40px]">
        {rejected ? "Correct your details and resubmit" : "Join the Salem pilot"}
      </h1>
      <p className="mt-2 max-w-[58ch] text-[13px] leading-relaxed text-ink-2">
        {rejected
          ? "Your last application needs changes before it can go live. Correct the details below and resubmit. The studio goes back to the admin verification queue."
          : "        Tell customers how you work. An Oviyam administrator reviews every application before your profile appears in discovery — nothing is published automatically."}
      </p>
      <p className="mt-2 text-[12px] text-ink-3">
        Required fields must be filled. Optional fields can stay empty.
      </p>
      {rejected?.reviewNote && (
        <p className="mt-3 rounded-[10px] border border-temple/30 bg-temple-soft px-3 py-2.5 text-[12px] leading-relaxed text-temple" role="note">
          <span className="font-semibold">Admin note: </span>
          {rejected.reviewNote}
        </p>
      )}

      <ol className="mt-7 flex items-center gap-3 text-[11px] font-semibold">
        {["Studio", "Work & albums", "Review"].map((label, index) => (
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
            <Field label="Studio name" htmlFor="business" className="sm:col-span-2" requirement="required">
              <Input
                id="business"
                value={form.business}
                onChange={(event) => setForm({ ...form, business: event.target.value })}
                placeholder="e.g. Golden Hour Co."
              />
            </Field>
            <fieldset className="sm:col-span-2">
              <legend className="text-[13px] font-semibold text-ink">
                How do you work? <RequirementBadge kind="required" />
              </legend>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-3">
                A studio has a fixed premises. A freelancer works on location and gives a contact
                address. Oviyam checks the address either way.
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {WORKSPACE_TYPES.map((type) => {
                  const active = form.workspaceType === type;
                  return (
                    <label
                      key={type}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-[12px] border px-3.5 py-3 transition-colors",
                        active
                          ? "border-primary bg-primary/5"
                          : "border-line bg-surface hover:border-ink-3",
                      )}
                    >
                      <input
                        type="radio"
                        name="workspaceType"
                        value={type}
                        checked={active}
                        onChange={() => setForm({ ...form, workspaceType: type })}
                        className="mt-0.5 h-4 w-4 accent-ink"
                      />
                      <span>
                        <span className="block text-[13px] font-semibold text-ink">
                          {WORKSPACE_TYPE_LABELS[type]}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-3">
                          {type === "studio"
                            ? "Give the studio address customers can visit."
                            : "Give the address where Oviyam can reach you."}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <Field
              label={
                form.workspaceType
                  ? WORKSPACE_ADDRESS_LABELS[form.workspaceType]
                  : "Studio or contact address"
              }
              htmlFor="address"
              className="sm:col-span-2"
              requirement="required"
              hint="An administrator checks this before your profile goes live."
            >
              <Input
                id="address"
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
                placeholder={
                  form.workspaceType === "freelancer"
                    ? "Door number, street, area, city, PIN"
                    : "Shop number, street, area, city, PIN"
                }
                required
              />
            </Field>
            <Field label="Base city" htmlFor="city" requirement="required">
              <Select id="city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })}>
                {CITIES.map((city) => <option key={city}>{city}</option>)}
              </Select>
            </Field>
            <Field label="Service areas" htmlFor="areas" hint="Separate with commas." requirement="required">
              <Input
                id="areas"
                value={form.areas}
                onChange={(event) => setForm({ ...form, areas: event.target.value })}
                placeholder="Salem, Yercaud"
              />
            </Field>
            <div className="sm:col-span-2">
              <p className="text-[13px] font-semibold text-ink">
                What do you shoot? <RequirementBadge kind="required" />
              </p>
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
                        "rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors",
                        active
                          ? "border-primary bg-primary text-on-primary"
                          : "border-line bg-surface text-ink-2 hover:border-ink-3",
                      )}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>
            <Field label="Years of experience" htmlFor="experience" requirement="required">
              <Input
                id="experience"
                type="number"
                min={0}
                max={60}
                value={form.experience}
                onChange={(event) => setForm({ ...form, experience: event.target.value })}
              />
            </Field>
            <Field label="Starting price (₹)" htmlFor="price" requirement="required">
              <Input
                id="price"
                type="number"
                min={0}
                step={500}
                value={form.startingPrice}
                onChange={(event) => setForm({ ...form, startingPrice: event.target.value })}
              />
            </Field>
            <Field
              label="Contact email"
              htmlFor="contactEmail"
              hint="Shown to customers only after a request."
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
            <Field label="Phone" htmlFor="phone" requirement="optional">
              <Input
                id="phone"
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
              />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <Field
              label="Introduction"
              htmlFor="bio"
              hint="How you work, in at least 30 characters. This appears on your public profile."
              requirement="required"
            >
              <Textarea
                id="bio"
                value={form.bio}
                onChange={(event) => setForm({ ...form, bio: event.target.value })}
                placeholder="Natural-light sessions, two photographers, calm around elders…"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Professional references" htmlFor="references" requirement="optional">
                <Textarea
                  id="references"
                  className="min-h-[90px]"
                  value={form.references}
                  onChange={(event) => setForm({ ...form, references: event.target.value })}
                />
              </Field>
              <Field label="Previous albums or work samples" htmlFor="previousAlbums" requirement="optional">
                <Textarea
                  id="previousAlbums"
                  className="min-h-[90px]"
                  value={form.previousAlbums}
                  onChange={(event) => setForm({ ...form, previousAlbums: event.target.value })}
                />
              </Field>
            </div>

            <div className="rounded-[14px] border border-line bg-paper/60 p-4">
              <label className="flex items-start gap-2.5 text-[13px] font-semibold text-ink">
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
                  className="mt-0.5 h-4 w-4 accent-ink"
                />
                Offer album services to customers
                <RequirementBadge kind="optional" />
              </label>
              <div className="mt-3 space-y-2 pl-6">
                {[
                  { key: "canDesign" as const, label: "I can design albums myself" },
                  { key: "canPrint" as const, label: "I can arrange album printing" },
                ].map((option) => (
                  <label
                    key={option.key}
                    className={cn(
                      "flex items-center gap-2.5 text-[12px]",
                      form.albumEnabled ? "text-ink-2" : "text-ink-3/60",
                    )}
                  >
                    <input
                      type="checkbox"
                      disabled={!form.albumEnabled}
                      checked={form.albumEnabled && form[option.key]}
                      onChange={(event) => setForm({ ...form, [option.key]: event.target.checked })}
                      className="h-4 w-4 accent-ink"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
                Album capability is verified by admin before customers can choose your studio for an
                album.
              </p>
            </div>

            <div className="rounded-[14px] border border-dashed border-line-strong bg-paper/60 p-4">
              <p className="text-[13px] font-semibold text-ink">
                Know a place we should scout? <RequirementBadge kind="optional" />
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-3">
                Not needed to apply. If you know a good Salem-area location, suggest it for the shoot
                locations page. An Oviyam administrator reviews it before anything is published.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Place name" htmlFor="suggestionName">
                  <Input
                    id="suggestionName"
                    value={form.suggestionName}
                    onChange={(event) => setForm({ ...form, suggestionName: event.target.value })}
                    placeholder="e.g. Mango orchard near Omalur"
                  />
                </Field>
                <Field
                  label="Why it works"
                  htmlFor="suggestionNote"
                  hint="Light, access, a backdrop you use."
                >
                  <Input
                    id="suggestionNote"
                    value={form.suggestionNote}
                    onChange={(event) => setForm({ ...form, suggestionNote: event.target.value })}
                    placeholder="Golden-hour rows of trees"
                  />
                </Field>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="font-display text-[22px]">Review your application</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
              {[
                ["Studio", form.business],
                ["Works", form.workspaceType ? WORKSPACE_TYPE_LABELS[form.workspaceType] : "—"],
                ["Address", form.address],
                ["City", form.city],
                ["Areas", form.areas],
                ["Categories", form.categories.join(", ")],
                ["Experience", `${form.experience} years`],
                ["Starting price", `₹${Number(form.startingPrice).toLocaleString("en-IN")}`],
                ["Contact email", form.contactEmail || user.email],
                ["Phone", form.phone || "—"],
                ["Album services", form.albumEnabled ? [form.canDesign && "design", form.canPrint && "printing"].filter(Boolean).join(" · ") || "enabled" : "not offered"],
                ["Location suggestion", form.suggestionName || "—"],
              ].map(([label, value]) => (
                <div key={label} className="border-t border-line pt-2">
                  <dt className="text-[11px] text-ink-3">{label}</dt>
                  <dd className="mt-0.5 font-medium text-ink">{value || "—"}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-[11px] text-ink-3">Introduction</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{form.bio || "—"}</p>
            </div>
            <p className="mt-4 rounded-[10px] bg-marigold-soft px-3 py-2.5 text-[12px] leading-relaxed text-ink-2">
              {rejected ? (
                <>
                  Submitting puts your studio back in the <strong className="font-semibold">admin verification
                  queue</strong>. It stays hidden from customers until an administrator approves it.
                </>
              ) : (
                <>
                  Submitting creates a <strong className="font-semibold">pending</strong> studio profile. Nothing
                  is public until an administrator verifies it.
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
                    I accept the Oviyam studio terms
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
              disabled={!form.termsAccepted}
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
        title="Oviyam studio terms"
        description="These terms apply when you apply to join Oviyam as a studio or as a freelancer."
        footer={<Button onClick={() => setTermsOpen(false)}>Close</Button>}
      >
        <ol className="list-decimal space-y-2.5 pl-5 text-[13px] leading-relaxed text-ink-2">
          <li>
            <span className="font-semibold text-ink">True details.</span> The name, address, contact
            details, experience and starting price you give are true. A studio gives the address
            customers can visit. A freelancer gives a contact address where Oviyam can reach them.
          </li>
          <li>
            <span className="font-semibold text-ink">Admin verification.</span> Oviyam checks every
            detail before your profile goes live. Oviyam can ask for changes, reject an application,
            or remove a profile that breaks these terms.
          </li>
          <li>
            <span className="font-semibold text-ink">Your own work.</span> The photos you upload are
            your own work. You have the client's permission to show them on your profile.
          </li>
          <li>
            <span className="font-semibold text-ink">Prices and dates.</span> Keep package prices and
            availability current. Honour each booking you accept.
          </li>
          <li>
            <span className="font-semibold text-ink">After a shoot.</span> Share each client gallery
            with Oviyam through a Google Drive link, so the album work can start.
          </li>
          <li>
            <span className="font-semibold text-ink">Messages.</span> Keep talk with the Oviyam admin
            inside your studio workspace. Do not move customer details out of Oviyam without
            permission.
          </li>
          <li>
            <span className="font-semibold text-ink">Your account.</span> You are responsible for
            your login. Tell Oviyam at once if someone else gets into it.
          </li>
        </ol>
      </Dialog>
    </div>
  );
}
