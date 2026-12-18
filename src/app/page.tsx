import Link from "next/link";
import Feed from "@/components/feed/Feed";
import LectureList from "@/components/LectureList";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { FEED_PAGE, friendIds, loadFeed } from "@/lib/feed";
import { loadLectures } from "@/lib/lectures";
import { ordinal, rankBoard, type BoardRow } from "@/lib/rank";
import { laDateKey } from "@/lib/time";

const DAY = 86400_000;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string; n?: string }>;
}) {
  const { error, ok, n } = await searchParams;
  const { supabase, profile } = await requireUser();
  const limit = Math.min(200, Math.max(FEED_PAGE, Number(n) || FEED_PAGE));

  const now = new Date();
  const today = laDateKey(now);
  const [nearby, friends, { data: memberships }, { count: classCount }] = await Promise.all([
    loadLectures(supabase, profile.id, new Date(now.getTime() - DAY), new Date(now.getTime() + DAY)),
    friendIds(supabase, profile.id),
    supabase.from("group_members").select("groups(id, name)").eq("user_id", profile.id),
    supabase.from("classes").select("id", { count: "exact", head: true }).eq("user_id", profile.id).is("removed_at", null),
  ]);
  const todays = nearby.filter((l) => laDateKey(new Date(l.starts_at)) === today);

  const groups = (memberships ?? [])
    .flatMap((m) => (Array.isArray(m.groups) ? m.groups : m.groups ? [m.groups] : []) as { id: string; name: string }[])
    .sort((a, b) => a.name.localeCompare(b.name));

  const [boards, feed] = await Promise.all([
    Promise.all(groups.map((g) => supabase.rpc("group_leaderboard", { p_group: g.id }))),
    loadFeed(supabase, { userIds: [profile.id, ...friends], limit }),
  ]);
  const cards = groups.map((g, i) => {
    const ranked = rankBoard((boards[i].data ?? []) as BoardRow[], true);
    const me = ranked.find((r) => r.user_id === profile.id);
    return { ...g, place: me && me.pct !== null ? `${ordinal(me.rank)} of ${ranked.length}` : `${ranked.length} ${ranked.length === 1 ? "member" : "members"}` };
  });

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold tracking-tight">presence</h1>
      <Notice error={error} ok={ok} />

      <section className="-mx-4 flex gap-3 overflow-x-auto px-4 no-scrollbar" aria-label="Groups">
        {cards.map((g) => (
          <Link
            key={g.id}
            href={`/groups/${g.id}`}
            className="flex w-40 shrink-0 flex-col justify-between gap-6 rounded-2xl border border-line bg-card p-4"
          >
            <span className="truncate font-semibold">{g.name}</span>
            <span className="text-sm text-muted">{g.place}</span>
          </Link>
        ))}
        <Link
          href="/profile/groups"
          className="flex w-40 shrink-0 items-center justify-center rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted"
        >
          + Join or make a group
        </Link>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Today</h2>
        {!classCount ? (
          <p className="text-sm text-muted">
            <Link href="/profile/classes" className="underline">
              Add your classes
            </Link>{" "}
            to see your lectures here.
          </p>
        ) : todays.length ? (
          <LectureList lectures={todays} viewerId={profile.id} back="/" showDate={false} />
        ) : (
          <p className="text-sm text-muted">No lectures today.</p>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Feed</h2>
        <Feed
          posts={feed.posts}
          more={feed.more}
          viewerId={profile.id}
          moreHref={`/?n=${limit + FEED_PAGE}`}
          empty={
            <>
              Check-ins from you and your friends show up here.{" "}
              <Link href="/profile/friends" className="underline">
                Find friends
              </Link>
            </>
          }
        />
      </section>
    </div>
  );
}
