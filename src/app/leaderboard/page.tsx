import Link from "next/link";
import Header from "@/components/Header";
import { requireMember } from "@/lib/auth";

type Row = {
  id: string;
  display_name: string;
  quota: number;
  score: number;
  week_quota: number;
  week_score: number;
};

type Entry = { id: string; name: string; score: number; quota: number; pct: number | null };

// Ranks by attendance percentage. People with no lectures yet go to the bottom
// unranked, since there is nothing to compare.
function rank(entries: Entry[]) {
  const sorted = [...entries].sort(
    (a, b) => (b.pct ?? -1) - (a.pct ?? -1) || a.name.localeCompare(b.name),
  );
  const ranked = sorted.filter((e) => e.pct !== null);
  const lowest = Math.min(...ranked.map((e) => e.pct!));
  const allTied = ranked.length > 0 && ranked.every((e) => e.pct === lowest);
  return { sorted, isLast: (e: Entry) => !allTied && e.pct === lowest, allTied };
}

function Board({ title, entries, lastLabel }: { title: string; entries: Entry[]; lastLabel: string }) {
  const { sorted, isLast, allTied } = rank(entries);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {allTied && <p className="text-sm opacity-70">Everyone is tied.</p>}
      <ol className="flex flex-col gap-3">
        {sorted.map((e, i) => {
          const last = isLast(e);
          return (
            <li key={e.id}>
              <Link
                href={`/people/${e.id}`}
                className={`flex items-center justify-between rounded-lg border px-4 py-4 ${
                  last ? "border-red-500 bg-red-500/10" : "border-neutral-500/30"
                }`}
              >
                <div>
                  <p className="font-semibold">
                    {e.pct === null ? "–" : `${i + 1}.`} {e.name}
                    {last && <span className="ml-2 text-red-600">{lastLabel}</span>}
                  </p>
                  <p className="text-sm opacity-70">
                    {e.score} / {e.quota} · {e.quota - e.score} missed
                  </p>
                </div>
                <p className="text-lg font-bold">{e.pct === null ? "–" : `${e.pct}%`}</p>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const pct = (score: number, quota: number) =>
  quota ? Math.round((score / quota) * 1000) / 10 : null;

export default async function LeaderboardPage() {
  const { supabase, profile } = await requireMember();

  const { data } = await supabase
    .from("leaderboard")
    .select("id, display_name, quota, score, week_quota, week_score")
    .returns<Row[]>();
  const rows = data ?? [];

  const week = rows.map((r) => ({
    id: r.id,
    name: r.display_name,
    score: r.week_score,
    quota: r.week_quota,
    pct: pct(r.week_score, r.week_quota),
  }));
  const semester = rows.map((r) => ({
    id: r.id,
    name: r.display_name,
    score: r.score,
    quota: r.quota,
    pct: pct(r.score, r.quota),
  }));

  return (
    <div className="flex flex-col gap-8">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">Leaderboard</h1>
      <Board title="This week" entries={week} lastLabel="Last this week" />
      <Board title="Semester" entries={semester} lastLabel="Last place" />
      <p className="text-sm opacity-70">
        Ranked by percentage of your own lectures attended. The semester ranking decides who
        posts their transcript.
      </p>
    </div>
  );
}
