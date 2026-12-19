import type { SupabaseClient } from "@supabase/supabase-js";
import type { Face } from "@/components/AvatarStack";
import { avatarUrls } from "@/lib/avatars";

export type GroupCard = {
  id: string;
  name: string;
  banner: string;
  owner_id: string;
  starts_on: string;
  ends_on: string;
  invite_code: string;
  members: number;
  faces: Face[];
  memberIds: string[];
};

type MemberRow = {
  group_id: string;
  user_id: string;
  joined_at?: string;
  profiles: { username: string; avatar_path: string | null } | { username: string; avatar_path: string | null }[] | null;
};

// Groups I'm in (or the ones given), with member count and member photos.
// Only members of a group can read it, so this never shows anyone else's.
export async function loadGroupCards(supabase: SupabaseClient, onlyIds?: string[]): Promise<GroupCard[]> {
  let q = supabase
    .from("groups")
    .select("id, name, banner, owner_id, starts_on, ends_on, invite_code")
    .order("created_at");
  if (onlyIds) q = q.in("id", onlyIds);
  const { data: groups } = await q;
  if (!groups?.length) return [];

  const { data: rows } = await supabase
    .from("group_members")
    .select("group_id, user_id, profiles(username, avatar_path)")
    .in("group_id", groups.map((g) => g.id));
  const members = (rows ?? []) as unknown as MemberRow[];
  const prof = (m: MemberRow) => (Array.isArray(m.profiles) ? m.profiles[0] : m.profiles);
  const urls = await avatarUrls(supabase, members.map((m) => prof(m)?.avatar_path));

  return groups.map((g) => {
    const mine = members.filter((m) => m.group_id === g.id);
    // People with a photo first, so the stack shows real faces.
    const faces = mine
      .map((m) => {
        const p = prof(m);
        return { url: p?.avatar_path ? (urls.get(p.avatar_path) ?? null) : null, username: p?.username ?? "?" };
      })
      .sort((a, b) => Number(!!b.url) - Number(!!a.url));
    return { ...g, members: mine.length, faces, memberIds: mine.map((m) => m.user_id) } as GroupCard;
  });
}
