import { notFound } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import { requireMember } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import RejectForm from "./RejectForm";

const REJECT_WINDOW_MS = 48 * 60 * 60 * 1000;

type SubmissionDetail = {
  id: string;
  user_id: string;
  created_at: string;
  status: string;
  reject_reason: string | null;
  rejected_at: string | null;
  owner: { display_name: string } | null;
  rejecter: { display_name: string } | null;
  sessions: { starts_at: string; courses: { code: string } | null } | null;
  submission_files: { storage_path: string }[];
};

export default async function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireMember();

  const { data: sub } = await supabase
    .from("submissions")
    .select(
      `id, user_id, created_at, status, reject_reason, rejected_at,
       owner:profiles!submissions_user_id_fkey(display_name),
       rejecter:profiles!submissions_rejected_by_fkey(display_name),
       sessions(starts_at, courses(code)),
       submission_files(storage_path)`,
    )
    .eq("id", id)
    .maybeSingle<SubmissionDetail>();
  if (!sub) notFound();

  const paths = sub.submission_files.map((f) => f.storage_path).sort();
  const { data: signed } = paths.length
    ? await supabase.storage.from("notes").createSignedUrls(paths, 60 * 60)
    : { data: [] };

  const deadline = new Date(new Date(sub.created_at).getTime() + REJECT_WINDOW_MS);
  const canReject =
    sub.user_id !== profile.id && sub.status === "accepted" && Date.now() < deadline.getTime();

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <div>
        <Link href={`/people/${sub.user_id}`} className="text-sm underline">
          ← {sub.owner?.display_name}
        </Link>
        <h1 className="mt-2 text-2xl font-bold">
          {sub.sessions?.courses?.code} notes
        </h1>
        <p className="text-sm opacity-70">
          Lecture {sub.sessions && formatDateTime(sub.sessions.starts_at)} · uploaded{" "}
          {formatDateTime(sub.created_at)}
        </p>
      </div>

      {sub.status === "rejected" && (
        <div className="rounded-lg border border-red-500 bg-red-500/10 px-4 py-3 text-sm">
          Rejected by {sub.rejecter?.display_name}
          {sub.rejected_at && ` on ${formatDateTime(sub.rejected_at)}`}: {sub.reject_reason}
        </div>
      )}

      <div className="flex flex-col gap-3">
        {(signed ?? []).map((f) =>
          !f.signedUrl ? null : f.path?.endsWith(".pdf") ? (
            <a
              key={f.path}
              href={f.signedUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-neutral-500/50 px-4 py-3 text-center underline"
            >
              Open PDF
            </a>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f.path} src={f.signedUrl} alt="Notes page" className="w-full rounded-lg" />
          ),
        )}
      </div>

      {canReject && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">Reject these notes</h2>
          <p className="text-sm opacity-70">
            You can reject until {formatDateTime(deadline.toISOString())}.
          </p>
          <RejectForm submissionId={sub.id} />
        </section>
      )}
    </div>
  );
}
