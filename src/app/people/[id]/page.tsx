import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import { requireMember } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";

type SessionRow = { id: number; starts_at: string; courses: { code: string } | null };
type SubmissionRow = { id: string; session_id: number; status: string; reject_reason: string | null };

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireMember();

  const { data: person } = await supabase
    .from("profiles")
    .select("id, email, display_name")
    .eq("id", id)
    .maybeSingle();
  if (!person) notFound();

  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("course_id")
    .eq("email", person.email);
  const courseIds = (enrollments ?? []).map((e) => e.course_id as number);

  const { data: sessions } = await supabase
    .from("sessions")
    .select("id, starts_at, courses(code)")
    .in("course_id", courseIds)
    .eq("cancelled", false)
    .lte("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: false })
    .returns<SessionRow[]>();

  const { data: submissions } = await supabase
    .from("submissions")
    .select("id, session_id, status, reject_reason")
    .eq("user_id", id)
    .returns<SubmissionRow[]>();
  const bySession = new Map((submissions ?? []).map((s) => [s.session_id, s]));

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">{person.display_name}</h1>

      {!sessions?.length ? (
        <p className="opacity-70">No lectures yet.</p>
      ) : (
        <ul className="divide-y divide-neutral-500/30 rounded-lg border border-neutral-500/30">
          {sessions.map((s) => {
            const sub = bySession.get(s.id);
            return (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">{s.courses?.code}</p>
                  <p className="text-sm opacity-70">{formatDateTime(s.starts_at)}</p>
                  {sub?.status === "rejected" && (
                    <p className="text-sm text-red-600">Rejected: {sub.reject_reason}</p>
                  )}
                </div>
                {!sub ? (
                  <span className="text-sm text-red-600">Missed</span>
                ) : (
                  <Link href={`/submissions/${sub.id}`} className="text-sm underline">
                    {sub.status === "accepted" ? "View notes" : "View"}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
