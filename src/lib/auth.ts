import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  username: string;
  is_site_admin: boolean;
};

// Every signed-in page calls this. getClaims checks the login token's
// signature locally, which saves a round trip to Supabase on every page.
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, is_site_admin")
    .eq("id", userId)
    .maybeSingle<Profile>();
  if (!profile) redirect("/login");

  return { supabase, userId, profile };
}
