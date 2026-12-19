import Link from "next/link";
import Countdown from "@/components/Countdown";
import PostCard from "@/components/feed/PostCard";
import { card, pill, primaryButton } from "@/components/ui";
import { Check } from "@/components/icons";
import { SCENES } from "@/lib/banners";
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
          <span className={`${pill} bg-success/15 text-success`}>Happening now</span>
          <h1 className="mt-2 text-3xl font-extrabold">{selected.code}</h1>
          <p className="text-muted">
            {formatTime(selected.starts_at)}–{formatTime(selected.ends_at)}
          </p>
          <p className="mt-3 text-sm text-muted">
            Check-in closes in{" "}
            <Countdown to={checkinClosesAt(selected).toISOString()} className="font-bold text-accent" />
          </p>
        </div>
        {live.length > 1 && (
          <div className="flex justify-center gap-2">
            {live.map((l) => (
              <Link
                key={l.id}
                href={`/checkin?lecture=${l.id}`}
                className={`flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${l.id === selected.id ? "border-accent bg-accent/10 text-accent" : "border-line text-muted"}`}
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
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-ink" aria-hidden>
            <Check className="h-9 w-9" />
          </span>
          <h1 className="text-2xl font-bold">{posted ? "Posted" : "Checked in"}</h1>
          <p className="text-muted">{recent.code}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className={card}>
            <p className="text-3xl font-extrabold text-accent">{week.pct === null ? "–" : `${week.pct}%`}</p>
            <p className="text-xs text-muted">this week</p>
          </div>
          <div className={card}>
            <p className="text-3xl font-extrabold text-accent">{stats?.streak ?? 0}</p>
            <p className="text-xs text-muted">lecture streak</p>
          </div>
        </div>
        {posts[0] && <PostCard post={posts[0]} viewerId={profile.id} />}
      </div>
    );
  }

  // State 3: nothing live. Show the next lecture.
  const next = lectures.find((l) => lectureStatus(l, l.checkin, now) === "upcoming");
  const scene = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={SCENES.checkin}
      alt=""
      width={768}
      height={512}
      decoding="async"
      className="my-3 aspect-[3/2] w-full rounded-2xl object-cover"
    />
  );
  return (
    <div className="flex flex-col items-center gap-2 pt-8 text-center">
      {next ? (
        <>
          <p className="text-sm text-muted">Next lecture</p>
          <h1 className="text-3xl font-extrabold">{next.code}</h1>
          <p className="text-muted">
            {formatDate(next.starts_at)}, {formatTime(next.starts_at)}
          </p>
          <Countdown to={next.starts_at} className="mt-3 text-5xl font-extrabold text-accent tabular-nums" />
          {scene}
          <p className="max-w-xs text-sm text-muted">
            You can check in from the start of the lecture until 10 minutes after it ends.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold">No lectures coming up</h1>
          {scene}
          <p className="text-muted">Add your classes to start checking in.</p>
          <Link href="/profile/classes" className={`${primaryButton} mt-3 max-w-72`}>
            My classes
          </Link>
        </>
      )}
    </div>
  );
}
