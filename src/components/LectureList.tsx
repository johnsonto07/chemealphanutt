import Link from "next/link";
import { cancelLecture, undoCancel } from "@/app/actions";
import { formatDate, formatTime } from "@/lib/time";
import { lectureStatus, STATUS_COLOR, STATUS_LABEL, type CheckinRow, type LectureRow } from "@/lib/status";
import { secondaryButton } from "@/components/ui";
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
  if (lectures.length === 0) return <p className="text-muted">No lectures.</p>;

  return (
    <ul className="flex flex-col divide-y divide-line">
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

        return (
          <li key={l.id} className="flex flex-col gap-2 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="font-semibold">{l.code}</div>
                <div className="text-sm text-muted">
                  {showDate && `${formatDate(l.starts_at)}, `}
                  {formatTime(l.starts_at)}–{formatTime(l.ends_at)}
                </div>
              </div>
              <div className={`text-right text-sm font-medium ${STATUS_COLOR[status]}`}>
                {l.checkin ? (
                  <Link href={`/checkins/${l.checkin.id}`} className="underline">
                    {STATUS_LABEL[status]}
                  </Link>
                ) : (
                  STATUS_LABEL[status]
                )}
              </div>
            </div>

            {status === "live" && mine && (
              <Link
                href={`/checkin?lecture=${l.id}`}
                className="rounded-xl bg-foreground py-3 text-center font-semibold text-background"
              >
                Check in now
              </Link>
            )}

            {l.cancelled_at && l.cancel_reason && (
              <p className="text-sm text-muted">Reason: {l.cancel_reason}</p>
            )}

            {(canCancel || canUndo) && (
              <div className="flex gap-2">
                {canCancel && (
                  <form action={cancelLecture} className="flex flex-1 gap-2">
                    <input type="hidden" name="lecture_id" value={l.id} />
                    <input type="hidden" name="back" value={back} />
                    <input
                      name="reason"
                      placeholder="Why? (optional)"
                      maxLength={100}
                      className="min-w-0 flex-1 rounded-xl border border-line bg-card px-2 text-sm"
                    />
                    <SubmitButton
                      confirmMessage="Mark this lecture as cancelled? People in your groups can undo it for 48 hours."
                      className={secondaryButton}
                    >
                      Cancelled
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
            )}
          </li>
        );
      })}
    </ul>
  );
}
