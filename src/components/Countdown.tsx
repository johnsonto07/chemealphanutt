"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

// Counts down to `to`, then reloads the page's server data once.
export default function Countdown({ to, className }: { to: string; className?: string }) {
  const router = useRouter();
  const target = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= target) {
        clearInterval(t);
        setTimeout(() => router.refresh(), 1000);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [target, router]);

  return (
    <span className={`tabular-nums ${className ?? ""}`} suppressHydrationWarning>
      {now === null ? "\u00a0" : parts(target - now)}
    </span>
  );
}
