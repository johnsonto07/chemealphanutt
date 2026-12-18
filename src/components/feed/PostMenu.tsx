"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// The three-dots menu on someone else's post.
export default function PostMenu({ checkinId, canReject }: { checkinId: string; canReject: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="More"
        aria-expanded={open}
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-20 w-52 overflow-hidden rounded-xl border border-line bg-card text-sm shadow-lg">
          <Link href={`/checkins/${checkinId}`} className="block px-4 py-3">
            View post
          </Link>
          {canReject && (
            <Link href={`/checkins/${checkinId}#reject`} className="block border-t border-line px-4 py-3 text-red-300">
              Reject check-in
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
