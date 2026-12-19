import Link from "next/link";
import { cancelLecture, undoCancel } from "@/app/actions";
import { formatDate, formatTime } from "@/lib/time";
import { lectureStatus, STATUS_COLOR, STATUS_LABEL, type CheckinRow, type LectureRow } from "@/lib/status";
import { input, pill, secondaryButton } from "@/components/ui";
import { Book, Check, More } from "@/components/icons";
import SubmitButton from "@/components/SubmitButton";

export type LectureWithExtras = LectureRow & {
  code: string;
  checkin: CheckinRow | null;
};

const HOUR = 3600_000;

export default function LectureList({
  lectures,
  viewerId,
  back,
  showDate = true,
}: {
  lectures: LectureWithExtras[];
  viewerId: string;
  back: string;
  showDate?: boolean;
}) {
  const now = new Date();
  if (lectures.length === 0) return <p className="text-sm text-muted">No lectures.</p>;

  return (
    <ul className="flex flex-col gap-2">
      {lectures.map((l) => {
        const status = lectureStatus(l, l.checkin, now);
        const mine = l.user_id === viewerId;
        const canCancel =
          mine &&
          !l.cancelled_at &&
          !l.checkin &&
          !l.cancel_undone_by &&
          now.getTime() <= new Date(l.starts_at).getTime() + 48 * HOUR;
        const canUndo =
          !!l.cancelled_at &&
          (mine || now.getTime() <= new Date(l.cancelled_at).getTime() + 48 * HOUR);
        const when = `${showDate ? `${formatDate(l.starts_at)}, ` : ""}${formatTime(l.starts_at)}–${formatTime(l.ends_at)}`;

        const badge =
          status === "checked_in" ? (
            <span className={`${pill} border border-accent/40 bg-accent/15 text-accent`}>
              <Check className="h-3.5 w-3.5" /> Checked in
            </span>
          ) : status === "upcoming" ? (
            <span className="text-sm font-medium text-muted">{formatTime(l.starts_at)}</span>
          ) : status === "live" ? (
            <span className={`${pill} bg-success/15 text-success`}>Happening now</span>
          ) : (
            <span className={`${pill} ${status === "cancelled" ? "bg-raised text-muted" : "bg-danger/10 text-danger"}`}>
              {STATUS_LABEL[status]}
            </span>
          );

        return (
          <li key={l.id} className="rounded-2xl border border-line bg-card">
            <div className="flex min-h-16 items-center gap-3 px-3 py-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent" aria-hidden>
                <Book />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{l.code}</p>
                <p className="text-xs text-muted">{when}</p>
              </div>
              {l.checkin ? (
                <Link href={`/checkins/${l.checkin.id}`} aria-label={`${STATUS_LABEL[status]}: view post`}>
                  {badge}
                </Link>
              ) : (
                badge
              )}
              <span className={`sr-only ${STATUS_COLOR[status]}`}>{STATUS_LABEL[status]}</span>
            </div>

            {status === "live" && mine && (
              <div className="px-3 pb-3">
                <Link
                  href={`/checkin?lecture=${l.id}`}
                  className="flex min-h-11 items-center justify-center rounded-xl bg-accent font-bold text-accent-ink"
                >
                  Check in now
                </Link>
              </div>
            )}

            {l.cancelled_at && l.cancel_reason && (
              <p className="px-3 pb-3 text-sm text-muted">Reason: {l.cancel_reason}</p>
            )}

            {(canCancel || canUndo) && (
              <details className="group border-t border-line">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm text-muted [&::-webkit-details-marker]:hidden">
                  {canUndo ? "Cancelled by mistake?" : "Lecture cancelled?"}
                  <More className="h-5 w-5" />
                </summary>
                <div className="flex flex-col gap-2 px-3 pb-3">
                  {canCancel && (
                    <form action={cancelLecture} className="flex gap-2">
                      <input type="hidden" name="lecture_id" value={l.id} />
                      <input type="hidden" name="back" value={back} />
                      <input name="reason" placeholder="Why? (optional)" maxLength={100} className={`${input} h-11 min-w-0 flex-1 text-sm`} />
                      <SubmitButton
                        confirmMessage="Mark this lecture as cancelled? People in your groups can undo it for 48 hours."
                        className={secondaryButton}
                      >
                        Mark cancelled
                      </SubmitButton>
                    </form>
                  )}
                  {canUndo && (
                    <form action={undoCancel}>
                      <input type="hidden" name="lecture_id" value={l.id} />
                      <input type="hidden" name="back" value={back} />
                      <SubmitButton
                        confirmMessage="Undo this cancellation? The lecture will count again."
                        className={secondaryButton}
                      >
                        Undo cancel
                      </SubmitButton>
                    </form>
                  )}
                </div>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
