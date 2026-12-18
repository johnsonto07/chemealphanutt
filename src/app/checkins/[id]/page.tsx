import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Notice from "@/components/Notice";
import ConfirmButton from "@/components/ConfirmButton";
import { rejectCheckin } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { one } from "@/lib/one";
import { formatDateTime, formatTime } from "@/lib/time";
import { card, input } from "@/components/ui";

type Raw = {
  id: string;
  user_id: string;
  created_at: string;
  photo_path: string;
  on_campus: boolean | null;
  status: "accepted" | "rejected";
  reject_reason: string | null;
  rejected_at: string | null;
  photo_deleted_at: string | null;
  profiles: { username: string } | { username: string }[] | null;
  rejecter: { username: string } | { username: string }[] | null;
  lectures:
    | { starts_at: string; ends_at: string; classes: { code: string } | { code: string }[] | null }
    | { starts_at: string; ends_at: string; classes: { code: string } | { code: string }[] | null }[]
    | null;
};

export default async function CheckinDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { id } = await params;
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data } = await supabase
    .from("checkins")
    .select(
      "id, user_id, created_at, photo_path, on_campus, status, reject_reason, rejected_at, photo_deleted_at, profiles!checkins_user_id_fkey(username), rejecter:profiles!checkins_rejected_by_fkey(username), lectures(starts_at, ends_at, classes(code))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const c = data as unknown as Raw;
  const lecture = one(c.lectures);
  const code = one(lecture?.classes)?.code ?? "?";
  const username = one(c.profiles)?.username ?? "?";
  const rejecter = one(c.rejecter)?.username;

  let photoUrl: string | null = null;
  if (!c.photo_deleted_at) {
    const { data: signed } = await supabase.storage.from("checkins").createSignedUrl(c.photo_path, 600);
    photoUrl = signed?.signedUrl ?? null;
  }

  const mine = c.user_id === profile.id;
  const canReject =
    !mine && c.status === "accepted" && Date.now() <= new Date(c.created_at).getTime() + 48 * 3600_000;

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <div>
        <h1 className="text-2xl font-bold">
          {code} · <Link href={`/people/${c.user_id}`} className="underline">@{username}</Link>
        </h1>
        {lecture && (
          <p className="text-sm opacity-70">
            Lecture {formatDateTime(lecture.starts_at)}–{formatTime(lecture.ends_at)}
          </p>
        )}
      </div>
      <Notice error={error} ok={ok} />

      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt={`Check-in photo by @${username}`} className="w-full rounded-xl" />
      ) : (
        <p className="rounded-xl bg-neutral-500/10 p-6 text-center opacity-70">
          {c.photo_deleted_at ? "Photo deleted after 48 hours." : "Photo unavailable."}
        </p>
      )}

      <ul className="flex flex-col gap-1 text-sm">
        <li>Taken {formatDateTime(c.created_at)}</li>
        <li>
          Location:{" "}
          {c.on_campus === true ? "near campus" : c.on_campus === false ? "not near campus" : "not shared"}
        </li>
        <li className={c.status === "accepted" ? "text-green-600" : "text-red-600"}>
          {c.status === "accepted"
            ? "Accepted"
            : `Rejected${rejecter ? ` by @${rejecter}` : ""}: ${c.reject_reason ?? ""}`}
        </li>
      </ul>

      {canReject && (
        <form action={rejectCheckin} className={`${card} flex flex-col gap-3`}>
          <h2 className="font-semibold">Reject this check-in</h2>
          <p className="text-xs opacity-60">
            If the photo isn&apos;t from the lecture, reject it and it counts as a miss. You have
            48 hours from the check-in.
          </p>
          <input type="hidden" name="checkin_id" value={c.id} />
          <input name="reason" className={input} placeholder="Reason" maxLength={200} required />
          <ConfirmButton
            message={`Reject @${username}'s check-in? It will count as a miss.`}
            className="rounded-lg bg-red-600 py-3 font-semibold text-white"
          >
            Reject
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
