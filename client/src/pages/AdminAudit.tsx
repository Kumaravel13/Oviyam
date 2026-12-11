import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { get } from "../lib/api";
import { dateTimeLabel } from "../lib/format";
import { EmptyState, Input, Panel, Skeleton } from "../components/ui";

interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  diff?: Record<string, unknown>;
  at: string;
  actor: string;
}

export function AdminAudit() {
  const [filter, setFilter] = useState("");
  const audit = useQuery({ queryKey: ["admin", "audit"], queryFn: () => get<AuditEntry[]>("/admin/audit") });

  const items = (audit.data ?? []).filter((entry) => {
    if (!filter) return true;
    const haystack = `${entry.action} ${entry.actor} ${entry.entityType} ${JSON.stringify(entry.diff ?? {})}`.toLowerCase();
    return haystack.includes(filter.toLowerCase());
  });

  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight sm:text-[38px]">Audit log</h1>
          <p className="mt-1.5 text-[13px] text-ink-2">
            Every publish, rejection, assignment, price change and stage move, with the actor and time.
          </p>
        </div>
        <label className="relative block w-full max-w-[260px]">
          <span className="sr-only">Filter audit entries</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" aria-hidden />
          <Input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter actions or actors" className="h-9 pl-9 text-[12px]" />
        </label>
      </div>

      {audit.isLoading ? (
        <Skeleton className="mt-6 h-64 w-full rounded-[14px]" />
      ) : items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No entries match"
            body={filter ? "Try a broader filter." : "Audit entries appear as soon as administrative actions happen."}
          />
        </div>
      ) : (
        <Panel className="mt-6 p-0">
          <ul className="divide-y divide-line">
            {items.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-ink">{entry.action}</p>
                  <p className="mt-1 text-[11px] text-ink-2">
                    {entry.actor} · {entry.entityType} · {entry.entityId.slice(-8)}
                  </p>
                  {entry.diff && Object.keys(entry.diff).length > 0 && (
                    <p className="mt-1 max-w-[70ch] truncate text-[10px] text-ink-3">
                      {Object.entries(entry.diff)
                        .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : String(value)}`)
                        .join(" · ")}
                    </p>
                  )}
                </div>
                <time className="shrink-0 text-[10px] text-ink-3" dateTime={entry.at}>
                  {dateTimeLabel(entry.at)}
                </time>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
