import Link from "next/link";
import GroupCover from "@/components/GroupCover";
import GroupForms from "@/components/GroupForms";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { loadGroupCards } from "@/lib/groups";

export default async function MyGroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const { supabase } = await requireUser();
  const groups = await loadGroupCards(supabase);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My groups" back={{ href: "/profile", label: "Profile" }} />
      <Notice error={error} ok={ok} />

      {groups.length ? (
        <ul className="flex flex-col gap-3" aria-label="Your groups">
          {groups.map((g, i) => (
            <li key={g.id}>
              <Link href={`/groups/${g.id}`} aria-label={g.name} className="block">
                <GroupCover banner={g.banner} name={g.name} members={g.members} faces={g.faces} eager={i < 2} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-line bg-card p-4 text-muted">You&apos;re not in any groups yet.</p>
      )}

      <GroupForms back="/profile/groups" />
    </div>
  );
}
