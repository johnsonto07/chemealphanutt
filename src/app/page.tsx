import Link from "next/link";
import AvatarStack from "@/components/AvatarStack";
import { BannerImage, memberLabel } from "@/components/GroupCover";
import { ChevronRight, Plus } from "@/components/icons";
import Wordmark from "@/components/Wordmark";
import Feed from "@/components/feed/Feed";
import LectureList from "@/components/LectureList";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { FEED_PAGE, friendIds, loadFeed } from "@/lib/feed";
import { loadGroupCards } from "@/lib/groups";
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
  const [nearby, friends, groups, { count: classCount }] = await Promise.all([
    loadLectures(supabase, profile.id, new Date(now.getTime() - DAY), new Date(now.getTime() + DAY)),
    friendIds(supabase, profile.id),
    loadGroupCards(supabase),
    supabase.from("classes").select("id", { count: "exact", head: true }).eq("user_id", profile.id).is("removed_at", null),
  ]);
  const todays = nearby.filter((l) => laDateKey(new Date(l.starts_at)) === today);

  const [boards, feed] = await Promise.all([
    Promise.all(groups.map((g) => supabase.rpc("group_leaderboard", { p_group: g.id }))),
    loadFeed(supabase, { userIds: [profile.id, ...friends], limit }),
  ]);
  const cards = groups.map((g, i) => {
    const ranked = rankBoard((boards[i].data ?? []) as BoardRow[], true);
    const me = ranked.find((r) => r.user_id === profile.id);
    return { ...g, place: me && me.pct !== null ? `${ordinal(me.rank)} this week` : null };
  });

  return (
    <div className="flex flex-col gap-7">
      <header className="flex h-11 items-center">
        <h1>
          <Wordmark className="text-[2rem]" />
        </h1>
      </header>
      <Notice error={error} ok={ok} />

      <section className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 no-scrollbar" aria-label="Groups">
        {cards.map((g, i) => (
          <Link
            key={g.id}
            href={`/groups/${g.id}`}
            className="w-[17rem] shrink-0 snap-start overflow-hidden rounded-2xl border border-line bg-card"
          >
            <div className="relative h-28">
              <BannerImage banner={g.banner} eager={i < 2} />
              <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/50 to-transparent" />
              <div className="absolute bottom-0 left-3 translate-y-1/2">
                <AvatarStack faces={g.faces} total={g.members} size={36} max={3} />
              </div>
            </div>
            <div className="flex items-end gap-2 px-3 pb-3 pt-6">
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-lg font-bold">{g.name}</p>
                <p className="truncate text-sm text-muted">
                  {memberLabel(g.members)}
                  {g.place && <span className="text-accent"> · {g.place}</span>}
                </p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
            </div>
          </Link>
        ))}
        <Link
          href="/profile/groups"
          className={`flex shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-2xl border border-line bg-card text-sm font-semibold ${
            cards.length ? "w-24" : "w-full min-h-40"
          }`}
        >
          <Plus className="h-6 w-6" />
          {cards.length ? "Join" : "Join or make a group"}
        </Link>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Today</h2>
        {!classCount ? (
          <div className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">
            <Link href="/profile/classes" className="font-semibold text-accent underline underline-offset-4">
              Add your classes
            </Link>{" "}
            to see your lectures here.
          </div>
        ) : todays.length ? (
          <LectureList lectures={todays} viewerId={profile.id} back="/" showDate={false} />
        ) : (
          <div className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">No lectures today.</div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Feed</h2>
        <Feed
          posts={feed.posts}
          more={feed.more}
          viewerId={profile.id}
          moreHref={`/?n=${limit + FEED_PAGE}`}
          empty={
            <>
              Check-ins from you and your friends show up here.{" "}
              <Link href="/profile/friends" className="font-semibold text-accent underline underline-offset-4">
                Find friends
              </Link>
            </>
          }
        />
      </section>
    </div>
  );
}
