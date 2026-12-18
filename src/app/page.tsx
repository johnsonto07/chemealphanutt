import Link from "next/link";
import Header from "@/components/Header";
import LectureList from "@/components/LectureList";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { loadLectures } from "@/lib/lectures";
import { laDateKey } from "@/lib/time";

const DAY = 86400_000;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();

  const now = new Date();
  const today = laDateKey(now);
  const nearby = await loadLectures(
    supabase,
    profile.id,
    new Date(now.getTime() - DAY),
    new Date(now.getTime() + DAY),
  );
  const todays = nearby.filter((l) => laDateKey(new Date(l.starts_at)) === today);

  const [{ count: classCount }, { count: groupCount }] = await Promise.all([
    supabase.from("classes").select("id", { count: "exact", head: true }).eq("user_id", profile.id).is("removed_at", null),
    supabase.from("group_members").select("group_id", { count: "exact", head: true }).eq("user_id", profile.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">Today</h1>
      <Notice error={error} ok={ok} />

      {!classCount && (
        <p>
          Start by <Link href="/classes" className="underline">adding your classes</Link>.
        </p>
      )}
      {!groupCount && (
        <p>
          <Link href="/groups" className="underline">Make or join a group</Link> to compete with
          friends.
        </p>
      )}

      {todays.length > 0 ? (
        <LectureList lectures={todays} viewerId={profile.id} back="/" showDate={false} />
      ) : (
        classCount ? <p className="opacity-60">No lectures today.</p> : null
      )}

      <Link href={`/people/${profile.id}`} className="text-sm underline opacity-70">
        My history
      </Link>
    </div>
  );
}
