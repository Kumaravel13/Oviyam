import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useSession } from "../lib/session";
import { Button, Field, Input } from "../components/ui";

export function Register() {
  const { register, user, loading } = useSession();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) navigate("/", { replace: true });
  }, [loading, user, navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(form);
      navigate("/", { replace: true });
    } catch (registerError) {
      setError(registerError instanceof Error ? registerError.message : "Could not create the account");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[520px] px-5 py-12 sm:px-8 sm:py-16">
      <h1 className="text-[32px] leading-tight">Create your account</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
        Save your bookings, choose an album after the shoot and confirm receipt — all in one place.
      </p>

      <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
        <Field label="Full name" htmlFor="name">
          <Input
            id="name"
            autoComplete="name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
          />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            required
          />
        </Field>
        <Field label="Phone" htmlFor="phone" hint="Optional — shared with the studio only after you send a request.">
          <Input
            id="phone"
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
          />
        </Field>
        {error && (
          <p className="rounded-[10px] bg-temple-soft px-3 py-2 text-[12px] font-medium text-temple" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" block loading={busy}>
          Create account {!busy && <ArrowRight className="h-4 w-4" aria-hidden />}
        </Button>
      </form>

      <p className="mt-5 text-[12px] text-ink-2">
        Already have an account?{" "}
        <Link to="/login" className="link font-semibold">
          Sign in
        </Link>
      </p>
      <p className="mt-2 text-[12px] text-ink-2">
        Photographer?{" "}
        <Link to="/join" className="link font-semibold">
          Apply to join Oviyam
        </Link>
      </p>
    </div>
  );
}
