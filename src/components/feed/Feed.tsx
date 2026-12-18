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
  if (!posts.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div className="flex flex-col gap-8">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} viewerId={viewerId} />
      ))}
      {more && (
        <Link
          href={moreHref}
          scroll={false}
          className="rounded-xl border border-line py-3 text-center text-sm"
        >
          Load more
        </Link>
      )}
    </div>
  );
}
