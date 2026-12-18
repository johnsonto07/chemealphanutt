import type { SupabaseClient } from "@supabase/supabase-js";

export type FriendState = "friends" | "sent" | "received";

// Your friendship state with everyone you have a row with.
export async function friendStates(supabase: SupabaseClient, me: string) {
  const { data } = await supabase.from("friendships").select("user_a, user_b, requested_by, status");
  const map = new Map<string, FriendState>();
  for (const f of data ?? []) {
    const other = f.user_a === me ? f.user_b : f.user_a;
    map.set(other, f.status === "accepted" ? "friends" : f.requested_by === me ? "sent" : "received");
  }
  return map;
}
