import type { LectureWithExtras } from "@/components/LectureList";
import { checkinClosesAt } from "@/lib/status";
import { laDateKey } from "@/lib/time";

// YYYY-MM-DD of the Monday that starts the Berkeley week containing `now`.
export function weekStartKey(now = new Date()) {
  const key = laDateKey(now);
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

// A lecture counts once its check-in window has closed, or once it has a
// check-in. Cancelled lectures never count.
export function counts(l: LectureWithExtras, now = new Date()) {
  return !l.cancelled_at && (!!l.checkin || checkinClosesAt(l) <= now);
}

export function weekScore(lectures: LectureWithExtras[], now = new Date()) {
  const start = weekStartKey(now);
  const week = lectures.filter((l) => laDateKey(new Date(l.starts_at)) >= start && counts(l, now));
  const attended = week.filter((l) => l.checkin?.status === "accepted").length;
  return { quota: week.length, score: attended, pct: week.length ? Math.round((attended / week.length) * 100) : null };
}
