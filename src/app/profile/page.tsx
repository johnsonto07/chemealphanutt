import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { avatarUrls } from "@/lib/avatars";
import { friendStates } from "@/lib/friends";
import { card } from "@/components/ui";
import AvatarUpload from "./AvatarUpload";

type Stats = { quota: number; score: number; streak: number; weekly_wins: number };
type ClassStat = { class_id: string; code: string; quota: number; score: number };

const pct = (score: number, quota: number) => (quota ? `${Math.round((score / quota) * 100)}%` : "–");

export default async function ProfilePage() {
  const { supabase, profile } = await requireUser();

  const [{ data: me }, { data: stats }, { data: classStats }, states] = await Promise.all([
    supabase.from("profiles").select("avatar_path").eq("id", profile.id).single(),
    supabase.rpc("my_stats"),
    supabase.rpc("my_class_stats"),
    friendStates(supabase, profile.id),
  ]);
  const s = ((stats as Stats[] | null) ?? [])[0] ?? { quota: 0, score: 0, streak: 0, weekly_wins: 0 };
  const classes = (classStats as ClassStat[] | null) ?? [];
  const urls = await avatarUrls(supabase, [me?.avatar_path]);
  const requests = [...states.values()].filter((v) => v === "received").length;

  const rows: { href: string; label: string; badge?: number }[] = [
    { href: "/profile/classes", label: "My classes" },
    { href: "/profile/groups", label: "My groups" },
    { href: "/profile/friends", label: "Friends", badge: requests },
    { href: "/profile/history", label: "History" },
    { href: "/profile/settings", label: "Settings" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-2 pt-2">
        <AvatarUpload
          userId={profile.id}
          username={profile.username}
          url={me?.avatar_path ? (urls.get(me.avatar_path) ?? null) : null}
          currentPath={me?.avatar_path ?? null}
        />
        <h1 className="text-xl font-bold">@{profile.username}</h1>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className={card}>
          <dt className="text-xs text-muted">Attendance</dt>
          <dd className="text-2xl font-bold">{pct(s.score, s.quota)}</dd>
        </div>
        <div className={card}>
          <dt className="text-xs text-muted">Streak</dt>
          <dd className="text-2xl font-bold">{s.streak}</dd>
        </div>
        <div className={card}>
          <dt className="text-xs text-muted">Weekly wins</dt>
          <dd className="text-2xl font-bold">{s.weekly_wins}</dd>
        </div>
      </dl>

      {classes.length > 0 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">By class</h2>
          <ul className="flex flex-col gap-2">
            {classes.map((c) => (
              <li key={c.class_id} className="flex items-center justify-between">
                <span>{c.code}</span>
                <span>
                  <span className="font-semibold">{pct(c.score, c.quota)}</span>
                  <span className="ml-2 text-sm text-muted">
                    {c.score}/{c.quota}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav className={`${card} p-0`}>
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="flex items-center justify-between px-4 py-4">
                <span>{r.label}</span>
                <span className="flex items-center gap-2 text-muted">
                  {!!r.badge && (
                    <span className="rounded-full bg-foreground px-2 text-xs font-semibold text-background">{r.badge}</span>
                  )}
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <form action="/auth/signout" method="post" className="flex justify-center">
        <button className="text-red-300">Sign out</button>
      </form>
    </div>
  );
}
