import Link from "next/link";
import Header from "@/components/Header";
import { requireUser } from "@/lib/auth";
import { loadLectures } from "@/lib/lectures";
import { lectureStatus } from "@/lib/status";
import { formatTime, laDateKey } from "@/lib/time";
import Camera from "./Camera";

const DAY = 86400_000;

export default async function CheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ lecture?: string }>;
}) {
  const { lecture: chosen } = await searchParams;
  const { supabase, profile } = await requireUser();

  const now = new Date();
  const lectures = await loadLectures(supabase, profile.id, new Date(now.getTime() - DAY), new Date(now.getTime() + DAY));
  const live = lectures.filter((l) => lectureStatus(l, l.checkin, now) === "live");
  const selected = live.find((l) => l.id === chosen) ?? (live.length === 1 ? live[0] : null);
  const nextToday = lectures.find(
    (l) => lectureStatus(l, l.checkin, now) === "upcoming" && laDateKey(new Date(l.starts_at)) === laDateKey(now),
  );

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">Check in</h1>

      {selected ? (
        <>
          <p>
            <span className="font-semibold">{selected.code}</span>{" "}
            <span className="opacity-70">
              {formatTime(selected.starts_at)}–{formatTime(selected.ends_at)}
            </span>
          </p>
          <Camera key={selected.id} lectureId={selected.id} userId={profile.id} />
        </>
      ) : live.length > 1 ? (
        <ul className="flex flex-col gap-2">
          {live.map((l) => (
            <li key={l.id}>
              <Link href={`/checkin?lecture=${l.id}`} className="block rounded-lg border border-neutral-500/30 p-4">
                <span className="font-semibold">{l.code}</span>{" "}
                <span className="opacity-70">until {formatTime(l.ends_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col gap-2">
          <p>None of your lectures is happening right now.</p>
          {nextToday && (
            <p className="opacity-70">
              Next: {nextToday.code} at {formatTime(nextToday.starts_at)}. You can check in from
              its start time until it ends.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
