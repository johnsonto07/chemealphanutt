"use client";

import { useEffect, useRef, useState } from "react";
import { More } from "@/components/icons";

// A three-dots button that opens a small list of actions. Closes on a tap
// outside or on Escape.
export default function Menu({ label = "More", children }: { label?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-expanded={open}
        className="-mr-1 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-raised"
      >
        <More className="h-5 w-5" />
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-20 w-56 divide-y divide-line overflow-hidden rounded-xl border border-line bg-raised shadow-lg shadow-black/40">
          {children}
        </div>
      )}
    </div>
  );
}
