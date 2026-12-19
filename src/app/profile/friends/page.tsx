import Link from "next/link";
import Avatar from "@/components/Avatar";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { acceptFriend, removeFriend } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { avatarUrls } from "@/lib/avatars";
import { friendStates, type FriendState } from "@/lib/friends";
import { secondaryButton } from "@/components/ui";

export default async function FriendsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();

  const states = await friendStates(supabase, profile.id);
  const ids = [...states.keys()];
  const { data: people } = ids.length
    ? await supabase.from("profiles").select("id, username, avatar_path").in("id", ids)
    : { data: [] };
  const urls = await avatarUrls(supabase, (people ?? []).map((p) => p.avatar_path));
  const byState = (s: FriendState) =>
    (people ?? []).filter((p) => states.get(p.id) === s).sort((a, b) => a.username.localeCompare(b.username));

  const row = (p: { id: string; username: string; avatar_path: string | null }, actions: React.ReactNode) => (
    <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
      <Avatar url={p.avatar_path ? urls.get(p.avatar_path) : null} username={p.username} size={48} />
      <Link href={`/people/${p.id}`} className="flex min-h-11 min-w-0 flex-1 items-center truncate font-bold">
        @{p.username}
      </Link>
      {actions}
    </li>
  );
  const hidden = (id: string) => (
    <>
      <input type="hidden" name="user_id" value={id} />
      <input type="hidden" name="back" value="/profile/friends" />
    </>
  );

  const received = byState("received");
  const friends = byState("friends");
  const sent = byState("sent");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Friends" back={{ href: "/profile", label: "Profile" }} />
      <Notice error={error} ok={ok} />

      {received.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-bold">Requests</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
            {received.map((p) =>
              row(
                p,
                <div className="flex gap-2">
                  <form action={acceptFriend}>
                    {hidden(p.id)}
                    <SubmitButton className="inline-flex min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-bold text-accent-ink disabled:opacity-50">
                      Accept
                    </SubmitButton>
                  </form>
                  <form action={removeFriend}>
                    {hidden(p.id)}
                    <SubmitButton className={secondaryButton}>Decline</SubmitButton>
                  </form>
                </div>,
              ),
            )}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-lg font-bold">Friends</h2>
        {friends.length ? (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
            {friends.map((p) =>
              row(
                p,
                <form action={removeFriend}>
                  {hidden(p.id)}
                  <SubmitButton
                    className="min-h-11 px-2 text-sm text-muted"
                    confirmMessage={`Remove @${p.username} as a friend?`}
                  >
                    Remove
                  </SubmitButton>
                </form>,
              ),
            )}
          </ul>
        ) : (
          <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">
            No friends yet. Open one of your groups and tap Add friend next to someone.
          </p>
        )}
      </section>

      {sent.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-bold">Sent</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
            {sent.map((p) =>
              row(
                p,
                <form action={removeFriend}>
                  {hidden(p.id)}
                  <SubmitButton className={`${secondaryButton} text-muted`}>Cancel</SubmitButton>
                </form>,
              ),
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
