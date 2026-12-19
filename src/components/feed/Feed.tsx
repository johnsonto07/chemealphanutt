import Link from "next/link";
import type { FeedPost } from "@/lib/feed";
import PostCard from "./PostCard";

// A list of posts. "Load more" reloads the page asking for more posts.
export default function Feed({
  posts,
  more,
  viewerId,
  moreHref,
  empty,
}: {
  posts: FeedPost[];
  more: boolean;
  viewerId: string;
  moreHref: string;
  empty: React.ReactNode;
}) {
  if (!posts.length) return <div className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">{empty}</div>;
  return (
    <div className="flex flex-col gap-4">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} viewerId={viewerId} />
      ))}
      {more && (
        <Link
          href={moreHref}
          scroll={false}
          className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-card text-sm font-medium"
        >
          Load more
        </Link>
      )}
    </div>
  );
}
