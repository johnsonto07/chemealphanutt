export type LectureRow = {
  id: string;
  user_id: string;
  starts_at: string;
  ends_at: string;
  cancelled_at: string | null;
  cancel_reason: string | null;
  cancel_undone_by: string | null;
};

export type CheckinRow = { id: string; status: "accepted" | "rejected" };

export type LectureStatus = "cancelled" | "checked_in" | "rejected" | "live" | "upcoming" | "missed";

// Check-in is open from the start of a lecture until 10 minutes after it ends.
export const GRACE_MS = 10 * 60_000;

export function checkinClosesAt(l: Pick<LectureRow, "ends_at">) {
  return new Date(new Date(l.ends_at).getTime() + GRACE_MS);
}

export function lectureStatus(l: LectureRow, c: CheckinRow | null, now = new Date()): LectureStatus {
  if (l.cancelled_at) return "cancelled";
  if (c) return c.status === "accepted" ? "checked_in" : "rejected";
  if (now < new Date(l.starts_at)) return "upcoming";
  if (now <= checkinClosesAt(l)) return "live";
  return "missed";
}

export const STATUS_LABEL: Record<LectureStatus, string> = {
  cancelled: "Cancelled",
  checked_in: "Checked in",
  rejected: "Rejected",
  live: "Happening now",
  upcoming: "Upcoming",
  missed: "Missed",
};

export const STATUS_COLOR: Record<LectureStatus, string> = {
  cancelled: "text-muted",
  checked_in: "text-green-400",
  rejected: "text-red-400",
  live: "text-foreground",
  upcoming: "text-muted",
  missed: "text-red-400",
};

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
