import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import Feed from "@/components/feed/Feed";
import FriendButton from "@/components/FriendButton";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { leaveGroup, removeMember, resetInvite } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { avatarUrls } from "@/lib/avatars";
import { FEED_PAGE, loadFeed } from "@/lib/feed";
import { friendStates } from "@/lib/friends";
import { siteOrigin } from "@/lib/origin";
import { rankBoard, type BoardRow } from "@/lib/rank";
import { weekStartKey } from "@/lib/week";
import { card, secondaryButton } from "@/components/ui";
import InviteLink from "./InviteLink";

function shortDate(d: string, year = true) {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(year ? { year: "numeric" } : {}),
  });
}

function addDays(key: string, days: number) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; error?: string; ok?: string; n?: string }>;
}) {
  const { id } = await params;
  const { view, error, ok, n } = await searchParams;
  const { supabase, profile } = await requireUser();
  const limit = Math.min(200, Math.max(FEED_PAGE, Number(n) || FEED_PAGE));

  const { data: group } = await supabase
    .from("groups")
    .select("id, name, owner_id, invite_code, starts_on, ends_on")
    .eq("id", id)
    .maybeSingle();
  if (!group) notFound();

  const [{ data: board }, { data: winners }, { data: members }, friends] = await Promise.all([
    supabase.rpc("group_leaderboard", { p_group: id }),
    supabase.rpc("group_week_winners", { p_group: id }),
    supabase.from("group_members").select("user_id, profiles(avatar_path)").eq("group_id", id),
    friendStates(supabase, profile.id),
  ]);
  const week = view !== "all";
  const rows = rankBoard((board ?? []) as BoardRow[], week);
  const memberIds = rows.map((r) => r.user_id);

  const thisWeek = weekStartKey();
  const lastWeek = addDays(thisWeek, -7);
  const crowned = new Set(
    ((winners ?? []) as { week_start: string; user_id: string }[])
      .filter((w) => w.week_start.slice(0, 10) === lastWeek)
      .map((w) => w.user_id),
  );

  const avatarPath = new Map(
    (members ?? []).map((m) => {
      const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      return [m.user_id as string, (p as { avatar_path: string | null } | null)?.avatar_path ?? null];
    }),
  );
  const [avatars, feed] = await Promise.all([
    avatarUrls(supabase, [...avatarPath.values()]),
    loadFeed(supabase, { userIds: memberIds, limit }),
  ]);
  const avatarOf = (uid: string) => {
    const p = avatarPath.get(uid);
    return p ? avatars.get(p) : null;
  };

  const isOwner = group.owner_id === profile.id;
  const inviteUrl = `${await siteOrigin()}/join/${group.invite_code}`;
  const here = `/groups/${id}`;
  const tab = (active: boolean) =>
    `flex-1 rounded-lg py-2 text-center text-sm ${active ? "bg-line font-semibold" : "text-muted"}`;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <PageHeader title={group.name} back={{ href: "/", label: "Home" }} />
        <p className="text-sm text-muted">
          {shortDate(group.starts_on)} to {shortDate(group.ends_on)}
        </p>
      </div>
      <Notice error={error} ok={ok} />

      <section className="flex flex-col gap-3">
        <div className="flex gap-2 rounded-xl bg-card p-1">
          <Link href={here} className={tab(week)} scroll={false}>
            This week
          </Link>
          <Link href={`${here}?view=all`} className={tab(!week)} scroll={false}>
            Overall
          </Link>
        </div>
        <ol className="flex flex-col divide-y divide-line">
          {rows.map((r) => (
            <li key={r.user_id} className="flex items-center gap-3 py-3">
              <span className="w-6 text-right font-semibold text-muted">{r.pct === null ? "–" : r.rank}</span>
              <Avatar url={avatarOf(r.user_id)} username={r.username} size={32} />
              <Link
                href={r.user_id === profile.id ? "/profile" : `/people/${r.user_id}`}
                className="min-w-0 flex-1 truncate"
              >
                {r.username}
                {crowned.has(r.user_id) && (
                  <span className="ml-1" role="img" aria-label="Won last week" title="Won last week">
                    👑
                  </span>
                )}
                {r.user_id === profile.id && <span className="text-muted"> (you)</span>}
              </Link>
              <span className="text-right">
                <span className="font-semibold">{r.pct === null ? "–" : `${Math.round(r.pct * 100)}%`}</span>
                <span className="ml-2 text-sm text-muted">
                  {r.s}/{r.q}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted">
          {week
            ? `Week resets ${shortDate(addDays(thisWeek, 7), false)} at midnight (Monday). `
            : ""}
          Percentage of lectures attended. A lecture counts once its check-in window closes.
          Cancelled lectures don&apos;t count.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Feed</h2>
        <Feed
          posts={feed.posts}
          more={feed.more}
          viewerId={profile.id}
          moreHref={`${here}${week ? "?" : "?view=all&"}n=${limit + FEED_PAGE}`}
          empty="No check-ins in this group yet."
        />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Members</h2>
        <ul className="flex flex-col divide-y divide-line">
          {[...rows]
            .sort((a, b) => a.username.localeCompare(b.username))
            .map((r) => (
              <li key={r.user_id} className="flex items-center gap-3 py-3">
                <Avatar url={avatarOf(r.user_id)} username={r.username} size={32} />
                <Link
                  href={r.user_id === profile.id ? "/profile" : `/people/${r.user_id}`}
                  className="min-w-0 flex-1 truncate"
                >
                  {r.username}
                  {r.user_id === group.owner_id && <span className="text-xs text-muted"> · owner</span>}
                </Link>
                {r.user_id !== profile.id && (
                  <>
                    <FriendButton userId={r.user_id} username={r.username} state={friends.get(r.user_id)} back={here} />
                    {isOwner && (
                      <form action={removeMember}>
                        <input type="hidden" name="group_id" value={id} />
                        <input type="hidden" name="user_id" value={r.user_id} />
                        <SubmitButton
                          confirmMessage={`Remove @${r.username} from ${group.name}?`}
                          className={`${secondaryButton} text-red-300`}
                        >
                          Remove
                        </SubmitButton>
                      </form>
                    )}
                  </>
                )}
              </li>
            ))}
        </ul>
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="font-semibold">Invite people</h2>
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted">Group code</span>
          <span className="font-mono text-3xl font-bold tracking-[0.3em]">{group.invite_code}</span>
        </div>
        <p className="text-xs text-muted">Friends can type this code under Profile → My groups, or open the link.</p>
        <InviteLink url={inviteUrl} groupName={group.name} />
        {isOwner && (
          <form action={resetInvite}>
            <input type="hidden" name="group_id" value={id} />
            <SubmitButton
              confirmMessage="Make a new code? The current code and link will stop working."
              className="text-sm text-muted underline"
            >
              Reset code
            </SubmitButton>
          </form>
        )}
      </section>

      <form action={leaveGroup}>
        <input type="hidden" name="group_id" value={id} />
        <SubmitButton
          confirmMessage={
            isOwner
              ? `Leave ${group.name}? Ownership passes to the person who has been in it longest.`
              : `Leave ${group.name}?`
          }
          className="text-sm text-red-300 underline"
        >
          Leave group
        </SubmitButton>
      </form>
    </div>
  );
}
