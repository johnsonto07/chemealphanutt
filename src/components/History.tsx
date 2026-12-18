import type { SupabaseClient } from "@supabase/supabase-js";
import LectureList from "@/components/LectureList";
import { loadLectures } from "@/lib/lectures";
import { lectureStatus } from "@/lib/status";

const DAY = 86400_000;

// A person's lectures: the next 7 days and the past 60 days.
export default async function History({
  supabase,
  personId,
  viewerId,
  back,
}: {
  supabase: SupabaseClient;
  personId: string;
  viewerId: string;
  back: string;
}) {
  const now = new Date();
  const lectures = await loadLectures(
    supabase,
    personId,
    new Date(now.getTime() - 60 * DAY),
    new Date(now.getTime() + 7 * DAY),
    false,
  );
  const upcoming = lectures.filter((l) => lectureStatus(l, l.checkin, now) === "upcoming").reverse();
  const past = lectures.filter((l) => lectureStatus(l, l.checkin, now) !== "upcoming");
  const mine = personId === viewerId;

  if (lectures.length === 0) {
    return (
      <p className="text-muted">
        {mine ? "No lectures yet." : "Nothing to show. You can see people who are your friends or share a group with you."}
      </p>
    );
  }

  return (
    <>
      {upcoming.length > 0 && (
        <section className="flex flex-col gap-1">
          <h2 className="font-semibold">Next 7 days</h2>
          {mine && (
            <p className="text-xs text-muted">
              If a professor cancels a lecture, mark it cancelled so it doesn&apos;t count.
            </p>
          )}
          <LectureList lectures={upcoming} viewerId={viewerId} back={back} />
        </section>
      )}
      {past.length > 0 && (
        <section className="flex flex-col gap-1">
          <h2 className="font-semibold">Past 60 days</h2>
          <LectureList lectures={past} viewerId={viewerId} back={back} />
        </section>
      )}
    </>
  );
}
