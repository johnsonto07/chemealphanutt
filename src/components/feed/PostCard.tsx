import Link from "next/link";
import Avatar from "@/components/Avatar";
import type { FeedPost } from "@/lib/feed";
import { formatDate, formatTime } from "@/lib/time";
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
    <article className="flex flex-col gap-2" data-post={post.id}>
      <header className="flex items-center gap-3">
        <Link href={profileHref}>
          <Avatar url={post.avatarUrl} username={post.username} />
        </Link>
        <div className="min-w-0 flex-1 leading-tight">
          <Link href={profileHref} className="font-semibold">
            {post.username}
          </Link>
          <p className="truncate text-xs text-muted">
            {lectureLabel(post)} · {formatDate(post.starts_at)} · {formatTime(post.created_at)}
          </p>
        </div>
        {!mine && <PostMenu checkinId={post.id} canReject={canReject} />}
      </header>

      <Link href={`/checkins/${post.id}`} className="relative block overflow-hidden rounded-2xl bg-card">
        {post.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.photoUrl} alt={`Check-in by ${post.username}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex aspect-[3/4] items-center justify-center text-muted">Photo unavailable</div>
        )}
        {post.status === "rejected" && (
          <span className="absolute left-3 top-3 rounded-full bg-red-500/90 px-2 py-0.5 text-xs font-semibold text-white">
            Rejected
          </span>
        )}
      </Link>

      <div className="flex items-center gap-4">
        <LikeButton checkinId={post.id} userId={viewerId} liked={post.liked} count={post.like_count} />
        <Link href={`/checkins/${post.id}#comments`} className="flex items-center gap-1.5 py-1 text-sm">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8}>
            <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v10a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z" />
          </svg>
          <span className="tabular-nums">{post.comment_count}</span>
        </Link>
      </div>
      {post.caption && <p className="text-sm">{post.caption}</p>}
    </article>
  );
}
