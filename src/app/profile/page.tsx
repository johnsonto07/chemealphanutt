import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { avatarUrls } from "@/lib/avatars";
import { friendStates } from "@/lib/friends";
import { card, pill } from "@/components/ui";
import { Cap, Check, ChevronRight, Clock, Flame, Settings, Trophy, UserPlus, Users } from "@/components/icons";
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

  const rows: { href: string; label: string; icon: typeof Cap; badge?: number }[] = [
    { href: "/profile/classes", label: "My classes", icon: Cap },
    { href: "/profile/groups", label: "My groups", icon: Users },
    { href: "/profile/friends", label: "Friends", icon: UserPlus, badge: requests },
    { href: "/profile/history", label: "History", icon: Clock },
    { href: "/profile/settings", label: "Settings", icon: Settings },
  ];
  const statCards = [
    { label: "Attendance", value: pct(s.score, s.quota), sub: s.quota ? `${s.score} / ${s.quota}` : null, icon: Check },
    { label: "Streak", value: `${s.streak} ${s.streak === 1 ? "day" : "days"}`, sub: null, icon: Flame },
    { label: "Weekly wins", value: String(s.weekly_wins), sub: null, icon: Trophy },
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
        <h1 className="text-2xl font-bold">@{profile.username}</h1>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {statCards.map((c) => (
          <div key={c.label} className="flex flex-col items-center gap-0.5 rounded-2xl border border-line bg-card px-1 py-3">
            <c.icon className="h-5 w-5 text-accent" />
            <dt className="text-xs text-muted">{c.label}</dt>
            <dd className="text-xl font-extrabold leading-tight">{c.value}</dd>
            {c.sub && <dd className="text-xs text-muted tabular-nums">{c.sub}</dd>}
          </div>
        ))}
      </dl>

      {classes.length > 0 && (
        <section className={card}>
          <h2 className="mb-2 font-bold">By class</h2>
          <ul className="flex flex-col gap-2">
            {classes.map((c) => (
              <li key={c.class_id} className="flex items-center justify-between">
                <span className="font-medium">{c.code}</span>
                <span>
                  <span className="font-bold text-accent">{pct(c.score, c.quota)}</span>
                  <span className="ml-2 text-sm text-muted tabular-nums">
                    {c.score}/{c.quota}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav aria-label="Profile" className="rounded-2xl border border-line bg-card">
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="flex min-h-14 items-center gap-3 px-4">
                <r.icon className="h-6 w-6 text-muted" />
                <span className="flex-1 font-medium">{r.label}</span>
                {!!r.badge && (
                  <span className={`${pill} bg-accent text-accent-ink`} aria-label={`${r.badge} new`}>
                    {r.badge}
                  </span>
                )}
                <ChevronRight className="h-5 w-5 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <form action="/auth/signout" method="post" className="flex justify-center">
        <button className="min-h-11 px-4 font-medium text-muted underline underline-offset-4">Sign out</button>
      </form>
    </div>
  );
}
