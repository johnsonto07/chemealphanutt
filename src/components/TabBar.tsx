"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function TabBar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const tabs = [
    { href: "/", label: "Home" },
    { href: "/submit", label: "Submit" },
    { href: "/leaderboard", label: "Leaderboard" },
    ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-neutral-500/30 bg-[var(--background)] pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md">
        {tabs.map((t) => {
          const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                className={`block py-4 text-center text-sm ${
                  active ? "font-semibold" : "opacity-60"
                }`}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
