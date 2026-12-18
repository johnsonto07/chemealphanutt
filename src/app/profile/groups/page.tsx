import Link from "next/link";
import GroupForms from "@/components/GroupForms";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { card } from "@/components/ui";

export default async function MyGroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const { supabase } = await requireUser();

  const { data: groups } = await supabase
    .from("groups")
    .select("id, name, group_members(count)")
    .order("created_at");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My groups" back={{ href: "/profile", label: "Profile" }} />
      <Notice error={error} ok={ok} />

      {groups?.length ? (
        <ul className="flex flex-col gap-3">
          {groups.map((g) => {
            const members = (g.group_members as unknown as { count: number }[])[0]?.count ?? 0;
            return (
              <li key={g.id}>
                <Link href={`/groups/${g.id}`} className={`${card} flex items-center justify-between`}>
                  <span className="font-semibold">{g.name}</span>
                  <span className="text-sm text-muted">
                    {members} {members === 1 ? "person" : "people"} ›
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted">You&apos;re not in any groups yet.</p>
      )}

      <GroupForms back="/profile/groups" />
    </div>
  );
}
