import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, LockKeyhole } from "lucide-react";
import type { Role } from "@oviyam/shared";
import { useSession, homeFor } from "../lib/session";
import { localizedRole, useI18n } from "../lib/i18n";
import { Button, Field, Input } from "../components/ui";

const demoAccounts: { role: Role; email: string; note: string }[] = [
  { role: "customer", email: "customer@oviyam.demo", note: "Priya Raman — books a shoot" },
  { role: "photographer", email: "photographer@oviyam.demo", note: "Karthik Photography — design + print" },
  { role: "photographer", email: "photographer2@oviyam.demo", note: "Divya Lens Studio — design only" },
  { role: "admin", email: "admin@oviyam.demo", note: "Oviyam control room" },
  { role: "designer", email: "designer@oviyam.demo", note: "Revathi — proof workspace" },
  { role: "delivery", email: "delivery@oviyam.demo", note: "Arun — handover queue" },
];

export function Login() {
  const { login, user, loading } = useSession();
  const { language, t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("customer@oviyam.demo");
  const [password, setPassword] = useState("Demo@123");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) navigate(homeFor(user.role), { replace: true });
  }, [loading, user, navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const signedIn = await login(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== "/login" ? from : homeFor(signedIn.role), { replace: true });
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : t("login.error"));
    } finally {
      setBusy(false);
    }
  }

  function useDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("Demo@123");
    setError(null);
  }

  return (
    <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-5 py-10 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:py-16">
      <section className="relative hidden overflow-hidden rounded-[22px] bg-primary p-8 text-on-primary md:flex md:flex-col md:justify-between">
        <div
          className="absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "radial-gradient(1200px 400px at 20% 0%, var(--color-marigold) 0%, transparent 60%), radial-gradient(700px 500px at 100% 100%, var(--color-ink-2) 0%, transparent 55%)",
          }}
          aria-hidden
        />
        <div className="relative">
          <p className="font-display text-[26px]">Oviyam</p>
          <p className="mt-1 text-[11px] tracking-[0.06em] text-paper/70">{t("login.panelTagline")}</p>
        </div>
        <div className="relative">
          <p className="font-display text-[38px] leading-[1.08] text-paper">
            {t("login.panelTitle")}
          </p>
          <p className="mt-4 max-w-[34ch] text-[13px] leading-relaxed text-paper/70">
            {t("login.panelBody")}
          </p>
        </div>
        <div className="relative flex items-center gap-2 text-[11px] text-paper/70">
          <LockKeyhole className="h-3.5 w-3.5" aria-hidden />
          {t("login.pilot")}
        </div>
      </section>

      <section className="mx-auto w-full max-w-[440px] md:max-w-none">
        <h1 className="text-[32px] leading-tight sm:text-[38px]">{t("login.title")}</h1>
        <p className="mt-2 text-[13px] text-ink-2">{t("login.subtitle")}</p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label={t("login.email")} htmlFor="email">
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </Field>
          <Field label={t("login.password")} htmlFor="password">
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>
          {error && (
            <p className="rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] font-medium text-temple" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" block loading={busy}>
            {busy ? t("login.signingIn") : t("login.submit")}
            {!busy && <ArrowRight className="h-4 w-4" aria-hidden />}
          </Button>
        </form>

        <div className="mt-7 border-t border-line pt-5">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-ink">{t("login.demo")}</p>
            <span className="text-[11px] text-ink-3">{t("login.passwordNote")}</span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => useDemo(account.email)}
                className="rounded-[10px] border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-ink-3 hover:bg-paper"
              >
                <span className="block text-[11px] font-semibold text-ink">
                  {localizedRole(account.role, language)}
                </span>
                <span className="mt-0.5 block text-[10px] text-ink-3">{account.email}</span>
                <span className="mt-0.5 block text-[10px] leading-tight text-ink-3">{account.note}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-3">
            <Loader2 className="hidden h-3 w-3" aria-hidden />
            {t("login.selectHint")}
          </p>
        </div>

        <p className="mt-6 text-[12px] text-ink-2">
          {t("login.newHere")}{" "}
          <Link to="/register" className="link font-semibold">
            {t("login.create")}
          </Link>
          {" · "}
          <Link to="/join" className="link font-semibold">
            {t("login.apply")}
          </Link>
        </p>
        <p className="mt-1 text-[12px] text-ink-2">
          <Link to="/join/partner" className="link font-semibold">
            {t("login.applyPartner")}
          </Link>
        </p>
      </section>
    </div>
  );
}
