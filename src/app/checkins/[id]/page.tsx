import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import PostCard from "@/components/feed/PostCard";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { addComment, deleteComment, rejectCheckin } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { avatarUrls } from "@/lib/avatars";
import { loadFeed } from "@/lib/feed";
import { one } from "@/lib/one";
import { formatDateTime } from "@/lib/time";
import { card, input, secondaryButton } from "@/components/ui";

type Comment = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  profiles: { username: string; avatar_path: string | null } | { username: string; avatar_path: string | null }[] | null;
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

  const [{ posts }, { data: extra }, { data: rawComments }] = await Promise.all([
    loadFeed(supabase, { ids: [id], limit: 1 }),
    supabase
      .from("checkins")
      .select("reject_reason, rejecter:profiles!checkins_rejected_by_fkey(username)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("checkin_comments")
      .select("id, user_id, body, created_at, profiles(username, avatar_path)")
      .eq("checkin_id", id)
      .order("created_at"),
  ]);
  const post = posts[0];
  if (!post) notFound();

  const comments = (rawComments ?? []) as unknown as Comment[];
  const avatars = await avatarUrls(supabase, comments.map((c) => one(c.profiles)?.avatar_path));
  const rejecter = one((extra as { rejecter: unknown } | null)?.rejecter as { username: string } | null)?.username;
  const here = `/checkins/${id}`;
  const mine = post.user_id === profile.id;
  const canReject =
    !mine && post.status === "accepted" && Date.now() <= new Date(post.created_at).getTime() + 48 * 3600_000;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Post" back={{ href: "/", label: "Home" }} />
      <Notice error={error} ok={ok} />

      <PostCard post={post} viewerId={profile.id} />

      <ul className="flex flex-col gap-1 text-sm text-muted">
        <li>Taken {formatDateTime(post.created_at)}</li>
        <li>
          Location:{" "}
          {post.on_campus === true ? "near campus" : post.on_campus === false ? "not near campus" : "not shared"}
        </li>
        {post.status === "rejected" && (
          <li className="text-danger">
            Rejected{rejecter ? ` by @${rejecter}` : ""}: {extra?.reject_reason ?? ""}
          </li>
        )}
      </ul>

      <section id="comments" className="flex flex-col gap-3">
        <h2 className="font-semibold">Comments</h2>
        {comments.length === 0 && <p className="text-sm text-muted">No comments yet.</p>}
        <ul className="flex flex-col gap-3">
          {comments.map((c) => {
            const who = one(c.profiles);
            const path = who?.avatar_path;
            return (
              <li key={c.id} className="flex gap-3">
                <Avatar url={path ? avatars.get(path) : null} username={who?.username ?? "?"} size={28} />
                <div className="min-w-0 flex-1 text-sm">
                  <Link href={c.user_id === profile.id ? "/profile" : `/people/${c.user_id}`} className="font-semibold">
                    {who?.username ?? "?"}
                  </Link>{" "}
                  <span className="break-words">{c.body}</span>
                </div>
                {c.user_id === profile.id && (
                  <form action={deleteComment}>
                    <input type="hidden" name="comment_id" value={c.id} />
                    <input type="hidden" name="back" value={`${here}#comments`} />
                    <SubmitButton className="text-xs text-muted" confirmMessage="Delete this comment?">
                      Delete
                    </SubmitButton>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
        <form action={addComment} className="flex gap-2">
          <input type="hidden" name="checkin_id" value={id} />
          <input type="hidden" name="back" value={`${here}#comments`} />
          <input name="body" className={input} placeholder="Add a comment" maxLength={300} required />
          <SubmitButton className={secondaryButton} pendingText="...">
            Post
          </SubmitButton>
        </form>
      </section>

      {canReject && (
        <form id="reject" action={rejectCheckin} className={`${card} flex flex-col gap-3`}>
          <h2 className="font-semibold">Reject this check-in</h2>
          <p className="text-xs text-muted">
            If the photo isn&apos;t from the lecture, reject it and it counts as a miss. You have
            48 hours from the check-in.
          </p>
          <input type="hidden" name="checkin_id" value={id} />
          <input name="reason" className={input} placeholder="Reason" maxLength={200} required />
          <SubmitButton
            confirmMessage={`Reject @${post.username}'s check-in? It will count as a miss.`}
            className="min-h-12 rounded-xl bg-danger py-3 font-bold text-accent-ink disabled:opacity-50"
            pendingText="Rejecting..."
          >
            Reject
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
