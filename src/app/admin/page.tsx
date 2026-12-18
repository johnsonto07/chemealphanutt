import Link from "next/link";
import { redirect } from "next/navigation";
import Header from "@/components/Header";
import { requireMember } from "@/lib/auth";
import { formatDateTime, formatTime, laDateKey } from "@/lib/time";
import { reverseRejection, setSessionCancelled } from "@/app/actions";

const DAY_MS = 24 * 60 * 60 * 1000;

type SessionRow = {
  id: number;
  starts_at: string;
  cancelled: boolean;
  courses: { code: string } | null;
};

type RejectedRow = {
  id: string;
  reject_reason: string | null;
  owner: { display_name: string } | null;
  rejecter: { display_name: string } | null;
  sessions: { starts_at: string; courses: { code: string } | null } | null;
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { supabase, profile } = await requireMember();
  if (!profile.is_admin) redirect("/");

  const params = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? params.date! : laDateKey(new Date());

  // Fetch a window around the chosen day, then keep the ones on that Berkeley date.
  const noonUtc = new Date(`${date}T12:00:00Z`).getTime();
  const { data: around } = await supabase
    .from("sessions")
    .select("id, starts_at, cancelled, courses(code)")
    .gte("starts_at", new Date(noonUtc - DAY_MS).toISOString())
    .lte("starts_at", new Date(noonUtc + 2 * DAY_MS).toISOString())
    .order("starts_at")
    .returns<SessionRow[]>();
  const sessions = (around ?? []).filter((s) => laDateKey(new Date(s.starts_at)) === date);

  const { data: rejected } = await supabase
    .from("submissions")
    .select(
      `id, reject_reason,
       owner:profiles!submissions_user_id_fkey(display_name),
       rejecter:profiles!submissions_rejected_by_fkey(display_name),
       sessions(starts_at, courses(code))`,
    )
    .eq("status", "rejected")
    .order("rejected_at", { ascending: false })
    .returns<RejectedRow[]>();

  return (
    <div className="flex flex-col gap-8">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">Admin</h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Cancel a lecture</h2>
        <form className="flex gap-2">
          <input
            type="date"
            name="date"
            defaultValue={date}
            className="flex-1 rounded-lg border border-neutral-500/50 bg-transparent px-3 py-2"
          />
          <button className="rounded-lg border border-neutral-500/50 px-4 py-2">Show</button>
        </form>
        {sessions.length === 0 ? (
          <p className="opacity-70">No lectures on this day.</p>
        ) : (
          <ul className="divide-y divide-neutral-500/30 rounded-lg border border-neutral-500/30">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between px-4 py-3">
                <div className={s.cancelled ? "line-through opacity-50" : ""}>
                  <p className="font-medium">{s.courses?.code}</p>
                  <p className="text-sm opacity-70">{formatTime(s.starts_at)}</p>
                </div>
                <form action={setSessionCancelled}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="cancelled" value={String(!s.cancelled)} />
                  <button className="text-sm underline">
                    {s.cancelled ? "Restore" : "Cancel lecture"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Rejections</h2>
        {!rejected?.length ? (
          <p className="opacity-70">No rejected submissions.</p>
        ) : (
          <ul className="divide-y divide-neutral-500/30 rounded-lg border border-neutral-500/30">
            {rejected.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="text-sm">
                  <Link href={`/submissions/${r.id}`} className="font-medium underline">
                    {r.owner?.display_name} · {r.sessions?.courses?.code}
                  </Link>
                  <p className="opacity-70">
                    {r.sessions && formatDateTime(r.sessions.starts_at)}
                  </p>
                  <p>
                    {r.rejecter?.display_name}: {r.reject_reason}
                  </p>
                </div>
                <form action={reverseRejection}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="text-sm underline">Reverse</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
