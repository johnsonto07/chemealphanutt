import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { loadGroupCards } from "@/lib/groups";

// The group, for its owner only. Members are sent back to the group page;
// anyone else gets a 404 (they can't read the group at all). The database
// checks ownership again when the form is saved.
export async function requireOwnGroup(id: string) {
  const { supabase, profile } = await requireUser();
  const [group] = await loadGroupCards(supabase, [id]);
  if (!group) notFound();
  if (group.owner_id !== profile.id) {
    redirect(`/groups/${id}?error=${encodeURIComponent("Only the group owner can edit the group")}`);
  }
  return group;
}
