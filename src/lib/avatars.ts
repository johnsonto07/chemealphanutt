import type { SupabaseClient } from "@supabase/supabase-js";

// Signed URLs (1 hour) for a set of avatar paths, keyed by path.
export async function avatarUrls(supabase: SupabaseClient, paths: (string | null | undefined)[]) {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  const map = new Map<string, string>();
  if (!unique.length) return map;
  const { data } = await supabase.storage.from("avatars").createSignedUrls(unique, 3600);
  for (const d of data ?? []) if (d.signedUrl && d.path) map.set(d.path, d.signedUrl);
  return map;
}
