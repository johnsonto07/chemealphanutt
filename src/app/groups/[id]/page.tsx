import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Notice from "@/components/Notice";
import ConfirmButton from "@/components/ConfirmButton";
import { leaveGroup, removeMember, resetInvite } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { siteOrigin } from "@/lib/origin";
import { card, secondaryButton } from "@/components/ui";
import InviteLink from "./InviteLink";

type Row = {
  user_id: string;
  username: string;
  quota: number;
  score: number;
  week_quota: number;
  week_score: number;
};

function shortDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; error?: string; ok?: string }>;
}) {
  const { id } = await params;
  const { view, error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data: group } = await supabase
    .from("groups")
    .select("id, name, owner_id, invite_code, starts_on, ends_on")
    .eq("id", id)
    .maybeSingle();
  if (!group) notFound();

  const { data: board } = await supabase.rpc("group_leaderboard", { p_group: id });
  const week = view !== "all";
  const rows = ((board ?? []) as Row[])
    .map((r) => {
      const quota = week ? r.week_quota : r.quota;
      const score = week ? r.week_score : r.score;
      return { ...r, q: quota, s: score, pct: quota ? score / quota : null };
    })
    .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || b.s - a.s || a.username.localeCompare(b.username));

  const isOwner = group.owner_id === profile.id;
  const inviteUrl = `${await siteOrigin()}/join/${group.invite_code}`;
  const tab = (active: boolean) =>
    `flex-1 rounded-lg py-2 text-center text-sm ${active ? "bg-neutral-500/20 font-semibold" : "opacity-60"}`;

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <div>
        <h1 className="text-2xl font-bold">{group.name}</h1>
        <p className="text-sm opacity-70">
          {shortDate(group.starts_on)} to {shortDate(group.ends_on)}
        </p>
      </div>
      <Notice error={error} ok={ok} />

      <div className="flex gap-2">
        <Link href={`/groups/${id}`} className={tab(week)}>
          This week
        </Link>
        <Link href={`/groups/${id}?view=all`} className={tab(!week)}>
          Overall
        </Link>
      </div>

      <ol className="flex flex-col divide-y divide-neutral-500/20">
        {rows.map((r, i) => (
          <li key={r.user_id} className="flex items-center gap-3 py-3">
            <span className="w-6 text-right font-semibold opacity-60">{i + 1}</span>
            <Link href={`/people/${r.user_id}`} className="flex-1 underline-offset-2 hover:underline">
              @{r.username}
              {r.user_id === profile.id && <span className="opacity-60"> (you)</span>}
            </Link>
            <span className="text-right">
              <span className="font-semibold">{r.pct === null ? "–" : `${Math.round(r.pct * 100)}%`}</span>
              <span className="ml-2 text-sm opacity-60">
                {r.s}/{r.q}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs opacity-60">
        Percentage of lectures attended. A lecture counts once it ends. Cancelled lectures
        don&apos;t count.
      </p>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="font-semibold">Invite people</h2>
        <div className="flex items-baseline justify-between">
          <span className="text-sm opacity-70">Group code</span>
          <span className="font-mono text-3xl font-bold tracking-[0.3em]">{group.invite_code}</span>
        </div>
        <p className="text-xs opacity-60">
          Friends can type this code on the Groups tab, or open the link.
        </p>
        <InviteLink url={inviteUrl} groupName={group.name} />
        {isOwner && (
          <form action={resetInvite}>
            <input type="hidden" name="group_id" value={id} />
            <ConfirmButton
              message="Make a new code? The current code and link will stop working."
              className="text-sm underline opacity-70"
            >
              Reset code
            </ConfirmButton>
          </form>
        )}
      </section>

      {isOwner && rows.length > 1 && (
        <section className={`${card} flex flex-col gap-2`}>
          <h2 className="font-semibold">Members</h2>
          {rows
            .filter((r) => r.user_id !== profile.id)
            .map((r) => (
              <form key={r.user_id} action={removeMember} className="flex items-center justify-between">
                <span>@{r.username}</span>
                <input type="hidden" name="group_id" value={id} />
                <input type="hidden" name="user_id" value={r.user_id} />
                <ConfirmButton message={`Remove @${r.username} from ${group.name}?`} className={secondaryButton}>
                  Remove
                </ConfirmButton>
              </form>
            ))}
        </section>
      )}

      <form action={leaveGroup}>
        <input type="hidden" name="group_id" value={id} />
        <ConfirmButton
          message={
            isOwner
              ? `Leave ${group.name}? Ownership passes to the person who has been in it longest.`
              : `Leave ${group.name}?`
          }
          className="text-sm text-red-600 underline"
        >
          Leave group
        </ConfirmButton>
      </form>
    </div>
  );
}
