import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BookingDto } from "@oviyam/shared";
import { CheckCircle2, ExternalLink, FolderUp } from "lucide-react";
import { get, post } from "../lib/api";
import { dateLabel } from "../lib/format";
import { Button, EmptyState, Panel, Skeleton, useToast } from "../components/ui";
import { StatusPill } from "../components/domain";

/**
 * Studios hand over the finished client gallery as a Google Drive link. The admin
 * opens the link, checks that the photos are there, and records the check.
 */
export function AdminHandover() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const bookings = useQuery({ queryKey: ["bookings"], queryFn: () => get<BookingDto[]>("/bookings") });

  const review = useMutation({
    mutationFn: (id: string) => post(`/bookings/${id}/handover/review`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.push({ title: "Photo handover checked", body: "The studio can see that Oviyam received the gallery." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not record the check",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  if (bookings.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1100px] space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48 w-full rounded-[14px]" />
      </div>
    );
  }

  const completed = (bookings.data ?? []).filter((booking) => booking.status === "shoot_completed");
  const waiting = completed.filter((booking) => booking.handover && !booking.handover.confirmedAt);
  const missing = completed.filter((booking) => !booking.handover);

  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <h1 className="text-[32px] leading-tight sm:text-[38px]">Photo handover</h1>
      <p className="mt-1.5 max-w-[70ch] text-[13px] leading-relaxed text-ink-2">
        After a shoot the studio shares the client gallery as a Google Drive link. Open the link, confirm the
        photographs are there, then record the check. Every link and check is kept in the booking history.
      </p>

      <div className="mt-5 flex flex-wrap gap-2 text-[11px] text-ink-2">
        <span className="rounded-full bg-paper-deep px-2.5 py-1 font-medium">{completed.length} completed shoots</span>
        <span className="rounded-full bg-marigold-soft px-2.5 py-1 font-medium text-marigold-deep">
          {waiting.length} waiting for a check
        </span>
        <span className="rounded-full bg-temple-soft px-2.5 py-1 font-medium text-temple">
          {missing.length} with no link yet
        </span>
      </div>

      <div className="mt-6 space-y-4">
        {completed.length === 0 && (
          <EmptyState
            icon={<FolderUp className="h-5 w-5" />}
            title="No completed shoots yet"
            body="When a studio marks a shoot complete, the Google Drive handover appears here."
          />
        )}

        {completed.map((booking) => (
          <Panel key={booking.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
                  {booking.code} <StatusPill status={booking.status} />
                </p>
                <h2 className="mt-1 font-display text-[20px] leading-tight">{booking.photographer.business}</h2>
                <p className="mt-1 text-[12px] text-ink-2">
                  {booking.customer.name} · {booking.occasion} · shoot {dateLabel(booking.eventDate)}
                </p>
              </div>
              {booking.handover?.confirmedAt ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-soft px-2.5 py-1 text-[11px] font-semibold text-leaf">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Checked
                </span>
              ) : booking.handover ? (
                <span className="rounded-full bg-marigold-soft px-2.5 py-1 text-[11px] font-semibold text-marigold-deep">
                  Waiting for your check
                </span>
              ) : (
                <span className="rounded-full bg-temple-soft px-2.5 py-1 text-[11px] font-semibold text-temple">
                  No Drive link yet
                </span>
              )}
            </div>

            {booking.handover ? (
              <div className="mt-4 rounded-[12px] border border-line bg-paper/50 p-4">
                <p className="text-[13px] font-semibold text-ink">Shared Google Drive gallery</p>
                <a
                  href={booking.handover.driveUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-1 inline-flex items-center gap-1.5 break-all text-[12px] font-medium text-marigold-deep hover:underline"
                >
                  {booking.handover.driveUrl}
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                </a>
                {booking.handover.note && (
                  <p className="mt-2 text-[12px] leading-relaxed text-ink-2">{booking.handover.note}</p>
                )}
                <p className="mt-2 text-[11px] text-ink-3">
                  Shared by {booking.handover.sharedBy} · {dateLabel(booking.handover.sharedAt)}
                  {booking.handover.confirmedBy ? ` · checked by ${booking.handover.confirmedBy}` : ""}
                </p>
                <div className="mt-3">
                  <Button
                    size="sm"
                    variant={booking.handover.confirmedAt ? "secondary" : "primary"}
                    loading={review.isPending && review.variables === booking.id}
                    onClick={() => review.mutate(booking.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {booking.handover.confirmedAt ? "Record the check again" : "Mark the handover checked"}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-[10px] bg-paper-deep/60 px-3 py-2.5 text-[12px] leading-relaxed text-ink-2">
                The studio has not shared a link. Ask the studio from the Admin desk, or wait for the handover.
              </p>
            )}
          </Panel>
        ))}
      </div>
    </div>
  );
}
