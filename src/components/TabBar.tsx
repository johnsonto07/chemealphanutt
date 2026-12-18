"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

function HomeIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}

function ProfileIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
    </svg>
  );
}

// Dims a tab's contents while the page it opens is loading, so a tap shows
// right away even on a slow connection.
function Pending({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={`contents ${pending ? "[&>*]:animate-pulse [&>*]:opacity-50" : ""}`}>{children}</span>;
}

// Pages without the tab bar: signing in, and the steps after sign-up.
const HIDDEN = ["/login", "/signup", "/forgot-password", "/reset-password", "/welcome", "/auth"];

export default function TabBar() {
  const pathname = usePathname();
  if (HIDDEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  const homeActive = pathname === "/" || pathname.startsWith("/groups/") || pathname.startsWith("/checkins/") || pathname.startsWith("/people/");
  const checkinActive = pathname.startsWith("/checkin") && !pathname.startsWith("/checkins/");
  const profileActive = pathname.startsWith("/profile");

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-md grid-cols-3 items-end">
        <li>
          <Link
            href="/"
            className={`flex flex-col items-center gap-0.5 py-2 text-xs ${homeActive ? "text-foreground" : "text-muted"}`}
          >
            <Pending>
              <HomeIcon />
              <span>Home</span>
            </Pending>
          </Link>
        </li>
        <li className="flex justify-center">
          <Link
            href="/checkin"
            aria-label="Check in"
            className={`-mt-6 mb-1 flex h-16 w-16 items-center justify-center rounded-full border-4 border-background shadow-lg ${
              checkinActive ? "bg-foreground text-background" : "bg-neutral-200 text-black"
            }`}
          >
            <Pending>
              <CameraIcon />
            </Pending>
          </Link>
        </li>
        <li>
          <Link
            href="/profile"
            className={`flex flex-col items-center gap-0.5 py-2 text-xs ${profileActive ? "text-foreground" : "text-muted"}`}
          >
            <Pending>
              <ProfileIcon />
              <span>Profile</span>
            </Pending>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
