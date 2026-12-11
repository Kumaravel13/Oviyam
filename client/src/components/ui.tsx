import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Link } from "react-router-dom";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertCircle, Check, Loader2, X } from "lucide-react";
import { cn } from "../lib/cn";
import { initials } from "../lib/format";
import { useI18n } from "../lib/i18n";

/* ── Buttons ─────────────────────────────────────────────────────────── */
const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,color,box-shadow,transform] duration-200 disabled:pointer-events-none disabled:opacity-55 active:translate-y-px",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary hover:bg-primary-deep",
        gold: "bg-marigold text-on-primary hover:bg-marigold-bright",
        secondary: "bg-surface text-ink border border-line-strong hover:border-ink-3 hover:bg-paper",
        ghost: "text-ink-2 hover:text-ink hover:bg-paper-deep/70",
        danger: "bg-temple text-on-primary hover:bg-temple-deep",
        subtle: "bg-sage text-ink hover:bg-sage-deep",
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-[15px]",
      },
      block: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "primary", size: "md", block: false },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonStyles> {
  loading?: boolean;
}

export function Button({ className, variant, size, block, loading, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonStyles({ variant, size, block }), className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({
  to,
  className,
  variant,
  size,
  block,
  children,
}: VariantProps<typeof buttonStyles> & { to: string; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn(buttonStyles({ variant, size, block }), className)}>
      {children}
    </Link>
  );
}

/* ── Form primitives ─────────────────────────────────────────────────── */
/** A small label that says whether a field must be filled. */
export function RequirementBadge({ kind }: { kind: "required" | "optional" }) {
  return (
    <span
      className={cn(
        "ml-1.5 inline-block rounded-full px-1.5 py-px align-middle text-[10px] font-semibold uppercase tracking-[0.04em]",
        kind === "required" ? "bg-marigold-soft text-ink-2" : "bg-paper-deep text-ink-3",
      )}
    >
      {kind === "required" ? "Required" : "Optional"}
    </span>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  requirement,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  requirement?: "required" | "optional";
  children: ReactNode;
  className?: string;
}) {
  const generatedId = useId();
  const hintId = `${generatedId}-hint`;
  const errorId = `${generatedId}-error`;
  const descriptionId = error ? errorId : hint ? hintId : undefined;

  // Point the control at its message so the error (or hint) is still announced
  // when the user tabs back to the field, not only when it first appears.
  const child = children as unknown as ReactElement<{
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
  }>;
  const control = isValidElement(children)
    ? cloneElement(child, {
        "aria-invalid": error ? true : undefined,
        "aria-describedby":
          [child.props["aria-describedby"], descriptionId].filter(Boolean).join(" ") || undefined,
      })
    : children;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-[12px] font-medium text-ink-2">
        {label}
        {requirement && <RequirementBadge kind={requirement} />}
      </label>
      {control}
      {error ? (
        <p id={errorId} className="flex items-center gap-1.5 text-[12px] font-medium text-temple" role="alert">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[12px] text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const Input = ({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) => (
  <input className={cn("field", className)} {...props} />
);

export const Textarea = ({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea className={cn("field min-h-[104px] resize-y leading-relaxed", className)} {...props} />
);

export const Select = ({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className={cn("field appearance-none bg-[right_0.9rem_center] pr-9", className)} {...props}>
    {children}
  </select>
);

/* ── Surfaces & labels ───────────────────────────────────────────────── */
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("panel p-5 sm:p-6", className)}>{children}</section>;
}

const pillStyles = cva("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold", {
  variants: {
    tone: {
      neutral: "bg-paper-deep text-ink-2",
      gold: "bg-marigold-soft text-marigold-deep",
      green: "bg-leaf-soft text-leaf",
      red: "bg-temple-soft text-temple",
      sage: "bg-sage text-ink",
      outline: "border border-line-strong text-ink-2",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Pill({
  tone,
  className,
  children,
}: VariantProps<typeof pillStyles> & { className?: string; children: ReactNode }) {
  return <span className={cn(pillStyles({ tone }), className)}>{children}</span>;
}

type HeadingTag = "h1" | "h2";

export function SectionHeading({
  title,
  description,
  action,
  className,
  headingLevel: Heading = "h2",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  headingLevel?: HeadingTag;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="max-w-2xl">
        <Heading className="text-[26px] leading-tight sm:text-[30px]">{title}</Heading>
        {description && <p className="mt-2 text-sm leading-relaxed text-ink-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Avatar({ name, className }: { name?: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sage text-[13px] font-semibold text-ink",
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/* ── States ──────────────────────────────────────────────────────────── */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { language, setLanguage, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("nav.language")}
      className={cn(
        "inline-flex h-8 items-center rounded-full border border-line bg-paper-deep/40 p-0.5",
        className,
      )}
    >
      {([
        { value: "en", label: "EN" },
        { value: "ta", label: "தமிழ்" },
      ] as const).map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => setLanguage(option.value)}
          aria-pressed={language === option.value}
          className={cn(
            "h-7 rounded-full px-2.5 text-[11px] font-semibold transition-colors",
            language === option.value
              ? "bg-surface text-ink shadow-quiet"
              : "text-ink-3 hover:text-ink",
          )}
        >
          <span lang={option.value} className={option.value === "ta" ? "font-tamil" : undefined}>
            {option.label}
          </span>
        </button>
      ))}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-[10px]", className)} aria-hidden />;
}

export function EmptyState({
  title,
  body,
  action,
  icon,
  headingLevel,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  icon?: ReactNode;
  /** Omitted for in-page empty states; set to "h1" when the state replaces the page. */
  headingLevel?: HeadingTag;
}) {
  const Heading = headingLevel ?? "p";
  return (
    <div className="flex flex-col items-start gap-3 rounded-[14px] border border-dashed border-line-strong bg-paper/60 px-5 py-8">
      {icon && <div className="text-ink-3">{icon}</div>}
      <div>
        <Heading className="font-display text-lg text-ink">{title}</Heading>
        <p className="mt-1 max-w-md text-sm leading-relaxed text-ink-2">{body}</p>
      </div>
      {action}
    </div>
  );
}

/**
 * A row of counted filter pills. The designer queue and the delivery queue use the same
 * control so the two read identically.
 */
export function FilterChips<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly { key: T; label: string; count: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            aria-pressed={active}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors",
              active
                ? "border-primary bg-primary text-on-primary"
                : "border-line bg-surface text-ink-2 hover:border-ink-3 hover:text-ink",
            )}
          >
            {item.label}{" "}
            <span className={cn("tabular-nums", active ? "text-paper/70" : "text-ink-3")}>
              {item.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-ink-2" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {label}
    </div>
  );
}

/* ── Dialog ──────────────────────────────────────────────────────────── */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] data-[state=open]:animate-[fade_180ms_ease-out]" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[22px] border border-line bg-surface p-6 shadow-[var(--shadow-dialog)] focus:outline-none data-[state=open]:animate-[menu_200ms_cubic-bezier(.2,.8,.2,1)]",
            wide ? "max-w-3xl" : "max-w-lg",
          )}
        >
          <div className="mb-4 pr-8">
            <DialogPrimitive.Title className="font-display text-[22px] leading-tight text-ink">
              {title}
            </DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-1.5 text-sm leading-relaxed text-ink-2">
                {description}
              </DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            className="absolute right-4 top-4 rounded-full p-1.5 text-ink-3 transition-colors hover:bg-paper-deep hover:text-ink"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
          {children}
          {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ── Tabs ────────────────────────────────────────────────────────────── */
export const TabsRoot = TabsPrimitive.Root;

export function TabsList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <TabsPrimitive.List
      className={cn("flex flex-wrap gap-1 rounded-full border border-line bg-surface p-1", className)}
    >
      {children}
    </TabsPrimitive.List>
  );
}

export function Tab({ value, children }: { value: string; children: ReactNode }) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className="rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-ink-2 transition-colors hover:text-ink data-[state=active]:bg-primary data-[state=active]:text-on-primary"
    >
      {children}
    </TabsPrimitive.Trigger>
  );
}

export const TabPanel = TabsPrimitive.Content;

/* ── Toasts ──────────────────────────────────────────────────────────── */
type ToastTone = "success" | "error" | "info";
interface ToastItem {
  id: number;
  title: string;
  body?: string;
  tone: ToastTone;
}
interface ToastContextValue {
  push: (toast: { title: string; body?: string; tone?: ToastTone }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
let toastId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef<number[]>([]);

  const remove = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    ({ title, body, tone = "success" }: { title: string; body?: string; tone?: ToastTone }) => {
      const id = ++toastId;
      setItems((current) => [...current.slice(-2), { id, title, body, tone }]);
      const timer = window.setTimeout(() => remove(id), 4500);
      timers.current.push(timer);
    },
    [remove],
  );

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(360px,calc(100%-2rem))] flex-col gap-2"
        aria-live="polite"
        role="status"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex items-start gap-3 rounded-[14px] border border-line bg-surface px-4 py-3 shadow-lift animate-menu"
          >
            <span
              className={cn(
                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                item.tone === "success" && "bg-leaf-soft text-leaf",
                item.tone === "error" && "bg-temple-soft text-temple",
                item.tone === "info" && "bg-sage text-ink",
              )}
            >
              {item.tone === "error" ? <X className="h-3 w-3" /> : <Check className="h-3 w-3" />}
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-ink">{item.title}</p>
              {item.body && <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">{item.body}</p>}
            </div>
            <button
              onClick={() => remove(item.id)}
              className="ml-auto text-ink-3 transition-colors hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
