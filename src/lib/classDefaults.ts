import type { SupabaseClient } from "@supabase/supabase-js";
import { laDateKey } from "@/lib/time";

const FALLBACK_LAST_DAY = "2027-04-30";

// Dates to prefill: the same semester as your most recently added class,
// otherwise today through the end of the spring term.
export async function classDateDefaults(supabase: SupabaseClient, userId: string) {
  const today = laDateKey(new Date());
  const { data } = await supabase
    .from("classes")
    .select("first_day, last_day")
    .eq("user_id", userId)
    .is("removed_at", null)
    .gte("last_day", today)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return {
    today,
    // The semester's real first day keeps lecture numbers right; past lectures
    // are never created.
    firstDay: data?.first_day ?? today,
    lastDay: data?.last_day ?? FALLBACK_LAST_DAY,
  };
}
