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

export function lectureStatus(l: LectureRow, c: CheckinRow | null, now = new Date()): LectureStatus {
  if (l.cancelled_at) return "cancelled";
  if (c) return c.status === "accepted" ? "checked_in" : "rejected";
  if (now < new Date(l.starts_at)) return "upcoming";
  if (now <= new Date(l.ends_at)) return "live";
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
  cancelled: "text-neutral-500",
  checked_in: "text-green-600",
  rejected: "text-red-600",
  live: "text-blue-600",
  upcoming: "opacity-60",
  missed: "text-red-600",
};

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
