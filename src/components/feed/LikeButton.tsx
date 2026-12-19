"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LikeButton({
  checkinId,
  userId,
  liked: initialLiked,
  count: initialCount,
}: {
  checkinId: string;
  userId: string;
  liked: boolean;
  count: number;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    const next = !liked;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    const supabase = createClient();
    const { error } = next
      ? await supabase.from("checkin_likes").insert({ checkin_id: checkinId, user_id: userId })
      : await supabase.from("checkin_likes").delete().eq("checkin_id", checkinId).eq("user_id", userId);
    // 23505: already liked in another tab. Anything else: undo.
    if (error && error.code !== "23505") {
      setLiked(!next);
      setCount((c) => c + (next ? -1 : 1));
    }
    setBusy(false);
  }

  return (
    <button
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? "Unlike" : "Like"}
      className="flex min-h-11 items-center gap-1.5 px-2 text-sm"
    >
      <svg
        viewBox="0 0 24 24"
        className={`h-6 w-6 ${liked ? "text-accent" : ""}`}
        fill={liked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
      </svg>
      <span className="tabular-nums">{count}</span>
    </button>
  );
}
