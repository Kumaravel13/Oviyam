import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PhotographerThreadDto } from "@oviyam/shared";
import { Lock, MessagesSquare, Send } from "lucide-react";
import { get, post } from "../lib/api";
import { timeAgo } from "../lib/format";
import { cn } from "../lib/cn";
import { Button, EmptyState, Panel, Skeleton, Textarea, useToast } from "../components/ui";
import { StatusPill } from "../components/domain";

/**
 * The studio ↔ admin conversation. Access is limited to the studio and administrators,
 * and the route layer enforces that for every read and write.
 */
export function AdminMessages() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [body, setBody] = useState("");

  const threads = useQuery({ queryKey: ["threads"], queryFn: () => get<PhotographerThreadDto[]>("/threads") });
  const active =
    threads.data?.find((thread) => thread.photographerId === selectedId) ?? threads.data?.[0] ?? null;

  const markRead = useMutation({
    mutationFn: (id: string) => post(`/threads/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["threads"] }),
  });

  const send = useMutation({
    mutationFn: () => post(`/threads/${active!.photographerId}/messages`, { body: body.trim() }),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["threads"] });
      toast.push({ title: "Message sent", body: "The studio sees it in their Admin desk." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not send the message",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  if (threads.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1100px] space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-72 w-full rounded-[14px]" />
      </div>
    );
  }

  const list = threads.data ?? [];

  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <h1 className="text-[32px] leading-tight sm:text-[38px]">Admin desk</h1>
      <p className="mt-1.5 max-w-[70ch] text-[13px] leading-relaxed text-ink-2">
        Talk to each studio about verification, handovers and album work. Only the studio and Oviyam
        administrators can read a thread.
      </p>

      {list.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<MessagesSquare className="h-5 w-5" />}
            title="No studios yet"
            body="A thread opens as soon as a studio applies to join Oviyam."
          />
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-4 lg:grid-cols-[300px_1fr]">
          <Panel className="p-0">
            <div className="border-b border-line px-4 py-3">
              <p className="text-[12px] font-semibold text-ink">Studios</p>
            </div>
            <ul className="max-h-[520px] overflow-y-auto">
              {list.map((thread) => {
                const current = active?.photographerId === thread.photographerId;
                const last = thread.messages.at(-1);
                return (
                  <li key={thread.photographerId}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(thread.photographerId);
                        setBody("");
                        if (thread.unread > 0) markRead.mutate(thread.photographerId);
                      }}
                      aria-current={current ? "true" : undefined}
                      className={cn(
                        "flex w-full flex-col gap-1 border-b border-line px-4 py-3 text-left transition-colors last:border-0",
                        current ? "bg-surface" : "hover:bg-paper",
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] font-semibold text-ink">{thread.business}</span>
                        {thread.unread > 0 && (
                          <span className="rounded-full bg-marigold px-1.5 py-0.5 text-[10px] font-bold text-on-primary">
                            {thread.unread}
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-ink-3">
                        {thread.name} · {last ? timeAgo(last.at) : "no messages"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>

          {active && (
            <Panel>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
                <div>
                  <h2 className="font-display text-[20px] leading-tight">{active.business}</h2>
                  <p className="mt-0.5 text-[11px] text-ink-3">
                    {active.name} · {active.messages.length} message{active.messages.length === 1 ? "" : "s"}
                  </p>
                </div>
                <StatusPill status={active.status} />
              </div>

              <p className="mt-3 flex items-start gap-1.5 rounded-[10px] bg-sage/60 px-3 py-2 text-[11px] leading-relaxed text-ink-2">
                <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                Secure thread. The conversation stays inside Oviyam. Do not ask for passwords or card
                details here.
              </p>

              <ul className="mt-4 max-h-[380px] space-y-3 overflow-y-auto pr-1">
                {active.messages.length === 0 && (
                  <li className="text-[12px] text-ink-2">
                    No messages yet. Say hello and explain what you need from this studio.
                  </li>
                )}
                {active.messages.map((message) => (
                  <li
                    key={message.id}
                    className={cn("flex", message.senderRole === "admin" ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[85%] rounded-[12px] px-3.5 py-2.5",
                        message.senderRole === "admin"
                          ? "bg-primary text-on-primary"
                          : "border border-line bg-paper/70 text-ink",
                      )}
                    >
                      <p className="text-[12px] leading-relaxed">{message.body}</p>
                      <p
                        className={cn(
                          "mt-1 text-[10px]",
                          message.senderRole === "admin" ? "text-on-primary/70" : "text-ink-3",
                        )}
                      >
                        {message.senderName} · {timeAgo(message.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-4 border-t border-line pt-4">
                <label htmlFor="admin-message" className="block text-[12px] font-medium text-ink-2">
                  Message to {active.business}
                </label>
                <Textarea
                  id="admin-message"
                  className="mt-1.5 min-h-[90px]"
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder="We checked the Drive link. Please add the reception photographs as well."
                />
                <Button
                  size="sm"
                  className="mt-2"
                  loading={send.isPending}
                  disabled={body.trim().length < 2}
                  onClick={() => send.mutate()}
                >
                  <Send className="h-3.5 w-3.5" /> Send message
                </Button>
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
