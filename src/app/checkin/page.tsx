import Link from "next/link";
import Countdown from "@/components/Countdown";
import PostCard from "@/components/feed/PostCard";
import { card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadFeed } from "@/lib/feed";
import { loadLectures } from "@/lib/lectures";
import { checkinClosesAt, lectureStatus } from "@/lib/status";
import { formatDate, formatTime, TZ } from "@/lib/time";
import { weekScore } from "@/lib/week";
import Camera from "./Camera";

const DAY = 86400_000;

export default async function CheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ lecture?: string; posted?: string }>;
}) {
  const { lecture: chosen, posted } = await searchParams;
  const { supabase, profile } = await requireUser();

  const now = new Date();
  // 8 days back covers this week's score; 8 days ahead finds the next lecture.
  const lectures = await loadLectures(supabase, profile.id, new Date(now.getTime() - 8 * DAY), new Date(now.getTime() + 8 * DAY));
  const live = lectures.filter((l) => lectureStatus(l, l.checkin, now) === "live");
  const selected = live.find((l) => l.id === chosen) ?? live[0] ?? null;

  // State 1: a lecture is live and I haven't checked in.
  if (selected) {
    const { data: n } = await supabase.rpc("lecture_number", { p_lecture: selected.id });
    const day = new Date(selected.starts_at).toLocaleDateString("en-US", { timeZone: TZ, weekday: "long" });
    const caption = [selected.code, n ? `Lecture ${n}` : null, day].filter(Boolean).join(" · ");
    return (
      <div className="flex flex-col gap-6">
        <div className="text-center">
          <p className="text-sm text-muted">Happening now</p>
          <h1 className="text-3xl font-bold">{selected.code}</h1>
          <p className="text-muted">
            {formatTime(selected.starts_at)}–{formatTime(selected.ends_at)}
          </p>
          <p className="mt-3 text-sm text-muted">
            Check-in closes in{" "}
            <Countdown to={checkinClosesAt(selected).toISOString()} className="font-semibold text-foreground" />
          </p>
        </div>
        {live.length > 1 && (
          <div className="flex justify-center gap-2">
            {live.map((l) => (
              <Link
                key={l.id}
                href={`/checkin?lecture=${l.id}`}
                className={`rounded-full border px-3 py-1 text-sm ${l.id === selected.id ? "border-foreground" : "border-line text-muted"}`}
              >
                {l.code}
              </Link>
            ))}
          </div>
        )}
        <Camera key={selected.id} lectureId={selected.id} userId={profile.id} defaultCaption={caption} />
      </div>
    );
  }

  // State 2: I checked in to a lecture that is still in its window (or just posted).
  const recent = lectures
    .filter((l) => l.checkin && (now <= checkinClosesAt(l) || posted))
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
  if (recent?.checkin) {
    const [{ posts }, { data: stats }] = await Promise.all([
      loadFeed(supabase, { ids: [recent.checkin.id], limit: 1 }),
      supabase.rpc("my_stats").single<{ streak: number }>(),
    ]);
    const week = weekScore(lectures, now);
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-black" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <h1 className="text-2xl font-bold">{posted ? "Posted" : "Checked in"}</h1>
          <p className="text-muted">{recent.code}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className={card}>
            <p className="text-3xl font-bold">{week.pct === null ? "–" : `${week.pct}%`}</p>
            <p className="text-xs text-muted">this week</p>
          </div>
          <div className={card}>
            <p className="text-3xl font-bold">{stats?.streak ?? 0}</p>
            <p className="text-xs text-muted">lecture streak</p>
          </div>
        </div>
        {posts[0] && <PostCard post={posts[0]} viewerId={profile.id} />}
      </div>
    );
  }

  // State 3: nothing live. Show the next lecture.
  const next = lectures.find((l) => lectureStatus(l, l.checkin, now) === "upcoming");
  return (
    <div className="flex flex-col items-center gap-3 pt-10 text-center">
      {next ? (
        <>
          <p className="text-sm text-muted">Next lecture</p>
          <h1 className="text-3xl font-bold">{next.code}</h1>
          <p className="text-muted">
            {formatDate(next.starts_at)}, {formatTime(next.starts_at)}
          </p>
          <Countdown to={next.starts_at} className="mt-4 text-5xl font-bold" />
          <p className="mt-2 max-w-xs text-sm text-muted">
            You can check in from the start of the lecture until 10 minutes after it ends.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold">No lectures coming up</h1>
          <p className="text-muted">Add your classes to start checking in.</p>
          <Link href="/profile/classes" className="mt-2 rounded-xl border border-line px-4 py-2">
            My classes
          </Link>
        </>
      )}
    </div>
  );
}
