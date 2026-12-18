import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  username: string;
  is_site_admin: boolean;
};

// Every signed-in page calls this.
export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, is_site_admin")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  if (!profile) redirect("/login");

  return { supabase, user, profile };
}
