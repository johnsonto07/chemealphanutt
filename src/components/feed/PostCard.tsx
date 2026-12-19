import Link from "next/link";
import Avatar from "@/components/Avatar";
import { Comment } from "@/components/icons";
import type { FeedPost } from "@/lib/feed";
import { formatDate, timeAgo } from "@/lib/time";
import LikeButton from "./LikeButton";
import PostMenu from "./PostMenu";

const REJECT_WINDOW_MS = 48 * 3600_000;

export function lectureLabel(p: Pick<FeedPost, "code" | "lecture_number">) {
  return p.lecture_number ? `${p.code} · Lecture ${p.lecture_number}` : p.code;
}

export default function PostCard({ post, viewerId }: { post: FeedPost; viewerId: string }) {
  const mine = post.user_id === viewerId;
  const canReject =
    !mine && post.status === "accepted" && Date.now() <= new Date(post.created_at).getTime() + REJECT_WINDOW_MS;
  const profileHref = mine ? "/profile" : `/people/${post.user_id}`;

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-card" data-post={post.id}>
      <header className="flex items-center gap-3 px-3 pt-3">
        <Link href={profileHref} aria-label={post.username}>
          <Avatar url={post.avatarUrl} username={post.username} size={40} />
        </Link>
        <div className="min-w-0 flex-1 leading-tight">
          <Link href={profileHref} className="font-bold">
            {post.username}
          </Link>
          <p className="truncate text-xs text-muted">
            <time dateTime={post.created_at} title={formatDate(post.created_at)}>
              {timeAgo(post.created_at)}
            </time>{" "}
            · {lectureLabel(post)}
          </p>
        </div>
        {!mine && <PostMenu checkinId={post.id} canReject={canReject} />}
      </header>

      <p className="px-3 pt-2 pb-2.5 text-sm">{post.caption || `Checked in to ${post.code}`}</p>

      <Link href={`/checkins/${post.id}`} className="relative mx-3 block overflow-hidden rounded-xl bg-raised" aria-label="Open post">
        {post.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.photoUrl}
            alt={`Check-in by ${post.username}`}
            className="aspect-[3/4] w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex aspect-[3/4] items-center justify-center text-muted">Photo unavailable</div>
        )}
        {post.status === "rejected" && (
          <span className="absolute left-3 top-3 rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-accent-ink">
            Rejected
          </span>
        )}
      </Link>

      <div className="flex items-center gap-2 px-1.5 py-1">
        <LikeButton checkinId={post.id} userId={viewerId} liked={post.liked} count={post.like_count} />
        <Link
          href={`/checkins/${post.id}#comments`}
          className="flex min-h-11 items-center gap-1.5 px-2 text-sm"
          aria-label={`${post.comment_count} comments`}
        >
          <Comment className="h-6 w-6" />
          <span className="tabular-nums">{post.comment_count}</span>
        </Link>
      </div>
    </article>
  );
}
