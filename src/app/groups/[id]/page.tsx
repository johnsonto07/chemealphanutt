import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import AvatarStack from "@/components/AvatarStack";
import Feed from "@/components/feed/Feed";
import FriendButton from "@/components/FriendButton";
import { BannerImage } from "@/components/GroupCover";
import { ArrowLeft, Calendar, Crown, Info, Pencil } from "@/components/icons";
import Menu from "@/components/Menu";
import Notice from "@/components/Notice";
import SubmitButton from "@/components/SubmitButton";
import { leaveGroup, removeMember, resetInvite } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { avatarUrls } from "@/lib/avatars";
import { FEED_PAGE, loadFeed } from "@/lib/feed";
import { friendStates } from "@/lib/friends";
import { siteOrigin } from "@/lib/origin";
import { rankBoard, type BoardRow } from "@/lib/rank";
import { weekStartKey } from "@/lib/week";
import { card, dangerLink, menuItem, pill } from "@/components/ui";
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
    .select("id, name, banner, owner_id, invite_code, starts_on, ends_on")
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
    `flex min-h-10 flex-1 items-center justify-center rounded-lg text-sm font-semibold ${
      active ? "bg-accent text-accent-ink" : "text-foreground"
    }`;
  const faces = [...rows]
    .map((r) => ({ url: avatarOf(r.user_id) ?? null, username: r.username }))
    .sort((a, b) => Number(!!b.url) - Number(!!a.url));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="relative -mx-4 -mt-[calc(env(safe-area-inset-top)+1rem)] h-[calc(13rem+env(safe-area-inset-top))] overflow-hidden">
          <BannerImage banner={group.banner} eager />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/10 to-black/30" />
          <Link
            href="/"
            aria-label="Back to Home"
            className="absolute left-2 top-[max(0.5rem,env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm"
          >
            <ArrowLeft className="h-6 w-6" />
          </Link>
          <div className="absolute bottom-2 left-4">
            <AvatarStack faces={faces} total={faces.length} size={48} max={4} />
          </div>
        </div>
        <div className="mt-2 flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight break-words">{group.name}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
              <Calendar className="h-4 w-4" />
              {shortDate(group.starts_on, false)} – {shortDate(group.ends_on, false)}
            </p>
          </div>
          {isOwner && (
            <Link
              href={`${here}/edit`}
              aria-label="Edit group"
              className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-raised"
            >
              <Pencil className="h-5 w-5" />
            </Link>
          )}
        </div>
      </div>
      <Notice error={error} ok={ok} />

      <section className="flex flex-col gap-2" aria-label="Standings">
        <div className="flex gap-1 rounded-xl border border-line bg-card p-1">
          <Link href={here} className={tab(week)} scroll={false} aria-current={week ? "page" : undefined}>
            This week
          </Link>
          <Link href={`${here}?view=all`} className={tab(!week)} scroll={false} aria-current={!week ? "page" : undefined}>
            Overall
          </Link>
        </div>
        <ol className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-card">
          {rows.map((r) => (
            <li key={r.user_id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex w-9 items-center justify-end gap-0.5 font-bold">
                {crowned.has(r.user_id) && <Crown className="h-4 w-4 text-accent" title="Won last week" />}
                {r.pct === null ? <span className="text-muted">–</span> : r.rank}
              </span>
              <Avatar url={avatarOf(r.user_id)} username={r.username} size={40} />
              <Link
                href={r.user_id === profile.id ? "/profile" : `/people/${r.user_id}`}
                className="min-w-0 flex-1 truncate font-semibold"
              >
                {r.username}
                {r.user_id === profile.id && <span className="font-normal text-muted"> (you)</span>}
              </Link>
              <span className="text-right leading-tight">
                <span className="block font-bold text-accent">{r.pct === null ? "–" : `${Math.round(r.pct * 100)}%`}</span>
                <span className="block text-xs text-muted tabular-nums">
                  {r.s} / {r.q}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
          <Info className="h-4 w-4" />
          {week ? `Week resets Monday, ${shortDate(addDays(thisWeek, 7), false)}` : "Since the group started"}
        </p>
        <p className="text-center text-xs text-muted">
          Percentage of lectures attended. A lecture counts once its check-in window closes. Cancelled lectures
          don&apos;t count.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Feed</h2>
        <Feed
          posts={feed.posts}
          more={feed.more}
          viewerId={profile.id}
          moreHref={`${here}${week ? "?" : "?view=all&"}n=${limit + FEED_PAGE}`}
          empty={
            <>
              <span className="block font-semibold text-foreground">No posts yet</span>
              Group check-ins will appear here.
            </>
          }
        />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">
          Members <span className="text-muted">({rows.length})</span>
        </h2>
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-card">
          {[...rows]
            .sort((a, b) => a.username.localeCompare(b.username))
            .map((r) => {
              const me = r.user_id === profile.id;
              const state = friends.get(r.user_id);
              return (
                <li key={r.user_id} className="flex items-center gap-3 py-1.5 pl-3 pr-2">
                  <Avatar url={avatarOf(r.user_id)} username={r.username} size={36} />
                  <Link
                    href={me ? "/profile" : `/people/${r.user_id}`}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-2"
                  >
                    <span className="truncate font-semibold">{r.username}</span>
                    {me && <span className="text-sm text-muted">(you)</span>}
                    {r.user_id === group.owner_id && <span className={`${pill} bg-accent text-accent-ink`}>Owner</span>}
                  </Link>
                  {!me && state === "friends" && <span className="text-xs text-muted">Friends</span>}
                  {!me && (
                    <Menu label={`Options for ${r.username}`}>
                      <Link href={`/people/${r.user_id}`} className={menuItem}>
                        View profile
                      </Link>
                      <FriendButton userId={r.user_id} username={r.username} state={state} back={here} inMenu />
                      {isOwner && (
                        <form action={removeMember}>
                          <input type="hidden" name="group_id" value={id} />
                          <input type="hidden" name="user_id" value={r.user_id} />
                          <SubmitButton
                            confirmMessage={`Remove @${r.username} from ${group.name}?`}
                            className={`${menuItem} text-danger`}
                          >
                            Remove from group
                          </SubmitButton>
                        </form>
                      )}
                    </Menu>
                  )}
                </li>
              );
            })}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Invite people</h2>
        <div className={`${card} flex flex-col gap-3`}>
          <InviteLink code={group.invite_code} url={inviteUrl} groupName={group.name} />
          <p className="text-xs text-muted">Friends can type this code under Profile → My groups, or open the link.</p>
          {isOwner && (
            <form action={resetInvite}>
              <input type="hidden" name="group_id" value={id} />
              <SubmitButton
                confirmMessage="Make a new code? The current code and link will stop working."
                className="min-h-11 text-sm text-muted underline underline-offset-4"
              >
                Reset code
              </SubmitButton>
            </form>
          )}
        </div>
      </section>

      <form action={leaveGroup} className="flex justify-center">
        <input type="hidden" name="group_id" value={id} />
        <SubmitButton
          confirmMessage={
            isOwner
              ? `Leave ${group.name}? Ownership passes to the person who has been in it longest.`
              : `Leave ${group.name}?`
          }
          className={dangerLink}
        >
          Leave group
        </SubmitButton>
      </form>
    </div>
  );
}
