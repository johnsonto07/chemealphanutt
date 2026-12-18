import type { SupabaseClient } from "@supabase/supabase-js";
import type { LectureWithExtras } from "@/components/LectureList";
import { one } from "@/lib/one";
import type { CheckinRow } from "@/lib/status";

const SELECT =
  "id, user_id, starts_at, ends_at, cancelled_at, cancel_reason, cancel_undone_by, classes(code), checkins(id, status)";

type Raw = Omit<LectureWithExtras, "code" | "checkin"> & {
  classes: { code: string } | { code: string }[] | null;
  checkins: CheckinRow | CheckinRow[] | null;
};

// Lectures for one person between two times, with class name and check-in.
export async function loadLectures(
  supabase: SupabaseClient,
  userId: string,
  from: Date,
  to: Date,
  ascending = true,
): Promise<LectureWithExtras[]> {
  const { data } = await supabase
    .from("lectures")
    .select(SELECT)
    .eq("user_id", userId)
    .gte("starts_at", from.toISOString())
    .lte("starts_at", to.toISOString())
    .order("starts_at", { ascending });

  return ((data ?? []) as unknown as Raw[]).map(({ classes, checkins, ...l }) => ({
    ...l,
    code: one(classes)?.code ?? "?",
    checkin: one(checkins),
  }));
}
