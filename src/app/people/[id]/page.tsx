import { notFound } from "next/navigation";
import Header from "@/components/Header";
import LectureList from "@/components/LectureList";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { loadLectures } from "@/lib/lectures";
import { lectureStatus } from "@/lib/status";

const DAY = 86400_000;

export default async function PersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { id } = await params;
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data: person } = await supabase.from("profiles").select("id, username").eq("id", id).maybeSingle();
  if (!person) notFound();

  // Lectures are only visible to people who share a group (enforced by RLS).
  const now = new Date();
  const lectures = await loadLectures(
    supabase,
    id,
    new Date(now.getTime() - 60 * DAY),
    new Date(now.getTime() + 7 * DAY),
    false,
  );
  const upcoming = lectures.filter((l) => lectureStatus(l, l.checkin, now) === "upcoming").reverse();
  const past = lectures.filter((l) => lectureStatus(l, l.checkin, now) !== "upcoming");
  const mine = id === profile.id;
  const back = `/people/${id}`;

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">{mine ? "My history" : `@${person.username}`}</h1>
      <Notice error={error} ok={ok} />

      {lectures.length === 0 && (
        <p className="opacity-60">
          {mine ? "No lectures yet." : "Nothing to show. You can only see people who share a group with you."}
        </p>
      )}

      {upcoming.length > 0 && (
        <section className="flex flex-col gap-1">
          <h2 className="font-semibold">Next 7 days</h2>
          {mine && (
            <p className="text-xs opacity-60">
              If a professor cancels a lecture, mark it cancelled so it doesn&apos;t count.
            </p>
          )}
          <LectureList lectures={upcoming} viewerId={profile.id} back={back} />
        </section>
      )}

      {past.length > 0 && (
        <section className="flex flex-col gap-1">
          <h2 className="font-semibold">Past 60 days</h2>
          <LectureList lectures={past} viewerId={profile.id} back={back} />
        </section>
      )}
    </div>
  );
}
