"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// More tabs (Check in, Groups) arrive in later phases.
const TABS = [{ href: "/", label: "Home" }];

export default function TabBar() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-neutral-500/30 bg-[var(--background)] pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md">
        {TABS.map((t) => {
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
