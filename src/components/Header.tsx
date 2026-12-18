import Link from "next/link";
import type { Profile } from "@/lib/auth";

export default function Header({ profile }: { profile: Profile }) {
  return (
    <header className="flex items-center justify-between gap-3 text-sm">
      <nav className="flex gap-4">
        <Link href="/" className="underline">
          Home
        </Link>
        <Link href="/leaderboard" className="underline">
          Leaderboard
        </Link>
        {profile.is_admin && (
          <Link href="/admin" className="underline">
            Admin
          </Link>
        )}
      </nav>
      <form action="/auth/signout" method="post">
        <button className="opacity-70 underline">Sign out</button>
      </form>
    </header>
  );
}
