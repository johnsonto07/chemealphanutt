"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Camera, Home, User } from "@/components/icons";

// Dims a tab's contents while the page it opens is loading, so a tap shows
// right away even on a slow connection.
function Pending({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={`contents ${pending ? "[&>*]:animate-pulse [&>*]:opacity-60" : ""}`}>{children}</span>;
}

// Pages without the tab bar: signing in, and the steps after sign-up.
const HIDDEN = ["/login", "/signup", "/forgot-password", "/reset-password", "/welcome", "/auth"];

export default function TabBar() {
  const pathname = usePathname();
  if (HIDDEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  const homeActive = pathname === "/" || pathname.startsWith("/groups/") || pathname.startsWith("/checkins/") || pathname.startsWith("/people/");
  const checkinActive = pathname.startsWith("/checkin") && !pathname.startsWith("/checkins/");
  const profileActive = pathname.startsWith("/profile");
  const side = (active: boolean) =>
    `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${active ? "text-accent" : "text-muted"}`;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-md grid-cols-3 items-end">
        <li>
          <Link href="/" className={side(homeActive)} aria-current={homeActive ? "page" : undefined}>
            <Pending>
              <Home className="h-6 w-6" />
              <span>Home</span>
            </Pending>
          </Link>
        </li>
        <li className="flex justify-center">
          <Link
            href="/checkin"
            aria-label="Check in"
            aria-current={checkinActive ? "page" : undefined}
            className={`-mt-7 mb-1.5 flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg shadow-black/40 ring-4 ring-background ${
              checkinActive ? "outline-2 outline-offset-2 outline-accent" : ""
            }`}
          >
            <Pending>
              <Camera className="h-7 w-7" />
            </Pending>
          </Link>
        </li>
        <li>
          <Link href="/profile" className={side(profileActive)} aria-current={profileActive ? "page" : undefined}>
            <Pending>
              <User className="h-6 w-6" />
              <span>Profile</span>
            </Pending>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
