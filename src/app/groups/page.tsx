import Link from "next/link";
import Header from "@/components/Header";
import Notice from "@/components/Notice";
import { createGroup, joinGroup } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { laDateKey } from "@/lib/time";
import { card, input, primaryButton } from "@/components/ui";

export default async function GroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data: groups } = await supabase
    .from("groups")
    .select("id, name, starts_on, ends_on, group_members(count)")
    .order("created_at");

  const today = laDateKey(new Date());

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">Groups</h1>
      <Notice error={error} ok={ok} />

      {groups?.length ? (
        <ul className="flex flex-col gap-3">
          {groups.map((g) => {
            const members = (g.group_members as unknown as { count: number }[])[0]?.count ?? 0;
            return (
              <li key={g.id}>
                <Link href={`/groups/${g.id}`} className={`${card} block`}>
                  <div className="font-semibold">{g.name}</div>
                  <div className="text-sm opacity-70">
                    {members} {members === 1 ? "person" : "people"}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="opacity-60">You&apos;re not in any groups yet.</p>
      )}

      <form action={joinGroup} className={`${card} flex flex-col gap-3`}>
        <h2 className="text-lg font-semibold">Join a group</h2>
        <input
          name="code"
          className={`${input} font-mono uppercase tracking-widest`}
          placeholder="Code, e.g. K7QM"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <button className={primaryButton}>Join</button>
      </form>

      <form action={createGroup} className={`${card} flex flex-col gap-3`}>
        <h2 className="text-lg font-semibold">Make a group</h2>
        <label className="flex flex-col gap-1">
          <span className="text-sm opacity-70">Name</span>
          <input name="name" className={input} maxLength={40} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-sm opacity-70">Starts</span>
            <input type="date" name="starts_on" defaultValue={today} className={input} required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm opacity-70">Ends</span>
            <input type="date" name="ends_on" defaultValue="2027-05-14" className={input} required />
          </label>
        </div>
        <p className="text-xs opacity-60">Only lectures between these dates count on the leaderboard.</p>
        <button className={primaryButton}>Make group</button>
      </form>
    </div>
  );
}
