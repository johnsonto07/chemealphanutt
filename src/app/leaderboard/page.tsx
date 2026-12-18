import Link from "next/link";
import Header from "@/components/Header";
import { requireMember } from "@/lib/auth";

type Row = { id: string; display_name: string; quota: number; score: number };

export default async function LeaderboardPage() {
  const { supabase, profile } = await requireMember();

  const { data } = await supabase
    .from("leaderboard")
    .select("id, display_name, quota, score")
    .returns<Row[]>();
  const rows = (data ?? []).sort(
    (a, b) => b.score - a.score || a.display_name.localeCompare(b.display_name),
  );

  const quota = rows[0]?.quota ?? 0;
  const lowest = Math.min(...rows.map((r) => r.score));
  const allTied = rows.every((r) => r.score === lowest);

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">Leaderboard</h1>
      <p className="text-sm opacity-70">
        {quota} {quota === 1 ? "lecture" : "lectures"} so far.
        {allTied && quota > 0 && " Everyone is tied."}
      </p>

      <ol className="flex flex-col gap-3">
        {rows.map((r, i) => {
          const last = quota > 0 && !allTied && r.score === lowest;
          const pct = quota ? Math.round((r.score / quota) * 100) : 0;
          return (
            <li key={r.id}>
              <Link
                href={`/people/${r.id}`}
                className={`flex items-center justify-between rounded-lg border px-4 py-4 ${
                  last
                    ? "border-red-500 bg-red-500/10"
                    : "border-neutral-500/30"
                }`}
              >
                <div>
                  <p className="font-semibold">
                    {i + 1}. {r.display_name}
                    {last && <span className="ml-2 text-red-600">Last place</span>}
                  </p>
                  <p className="text-sm opacity-70">{quota - r.score} missed</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold">
                    {r.score} / {quota}
                  </p>
                  <p className="text-sm opacity-70">{pct}%</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
