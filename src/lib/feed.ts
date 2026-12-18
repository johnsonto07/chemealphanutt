import type { SupabaseClient } from "@supabase/supabase-js";
import { avatarUrls } from "@/lib/avatars";

export type FeedPost = {
  id: string;
  user_id: string;
  username: string;
  avatar_path: string | null;
  created_at: string;
  caption: string | null;
  photo_path: string;
  status: "accepted" | "rejected";
  on_campus: boolean | null;
  lecture_id: string;
  starts_at: string;
  code: string;
  lecture_number: number | null;
  like_count: number;
  liked: boolean;
  comment_count: number;
  photoUrl: string | null;
  avatarUrl: string | null;
};

export const FEED_PAGE = 10;

const COLUMNS =
  "id, user_id, username, avatar_path, created_at, caption, photo_path, status, on_campus, lecture_id, starts_at, code, lecture_number, like_count, liked, comment_count";

// Posts by the given people, newest first, with signed photo and avatar URLs.
// `before` is an ISO time for paging.
export async function loadFeed(
  supabase: SupabaseClient,
  opts: { userIds?: string[]; ids?: string[]; before?: string | null; limit?: number },
): Promise<{ posts: FeedPost[]; more: boolean }> {
  const limit = opts.limit ?? FEED_PAGE;
  let q = supabase.from("feed_posts").select(COLUMNS).order("created_at", { ascending: false }).limit(limit + 1);
  if (opts.userIds) q = q.in("user_id", opts.userIds.length ? opts.userIds : ["00000000-0000-0000-0000-000000000000"]);
  if (opts.ids) q = q.in("id", opts.ids);
  if (opts.before) q = q.lt("created_at", opts.before);
  const { data } = await q;
  const rows = (data ?? []) as Omit<FeedPost, "photoUrl" | "avatarUrl">[];
  const more = rows.length > limit;
  const page = rows.slice(0, limit);

  const [photos, avatars] = await Promise.all([
    page.length
      ? supabase.storage.from("checkins").createSignedUrls(page.map((p) => p.photo_path), 3600)
      : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
    avatarUrls(supabase, page.map((p) => p.avatar_path)),
  ]);
  const photoMap = new Map((photos.data ?? []).map((d) => [d.path, d.signedUrl]));

  return {
    more,
    posts: page.map((p) => ({
      ...p,
      photoUrl: photoMap.get(p.photo_path) ?? null,
      avatarUrl: p.avatar_path ? (avatars.get(p.avatar_path) ?? null) : null,
    })),
  };
}

// Ids of my accepted friends.
export async function friendIds(supabase: SupabaseClient, me: string) {
  const { data } = await supabase
    .from("friendships")
    .select("user_a, user_b")
    .eq("status", "accepted")
    .or(`user_a.eq.${me},user_b.eq.${me}`);
  return (data ?? []).map((f) => (f.user_a === me ? f.user_b : f.user_a) as string);
}
