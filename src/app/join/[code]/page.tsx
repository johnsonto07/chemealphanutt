import Link from "next/link";
import { redirect } from "next/navigation";
import Header from "@/components/Header";
import Notice from "@/components/Notice";
import { joinGroup } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { primaryButton } from "@/components/ui";

export default async function JoinPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { code } = await params;
  const { error } = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data } = await supabase.rpc("group_preview", { p_code: code });
  const group = (data as { id: string; name: string; member_count: number }[] | null)?.[0];

  if (group) {
    const { data: member } = await supabase
      .from("group_members")
      .select("group_id")
      .eq("group_id", group.id)
      .eq("user_id", profile.id)
      .maybeSingle();
    if (member) redirect(`/groups/${group.id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <Notice error={error} />
      {group ? (
        <form action={joinGroup} className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold">Join {group.name}?</h1>
          <p className="opacity-70">
            {group.member_count} {group.member_count === 1 ? "person is" : "people are"} in this
            group. They&apos;ll be able to see your classes and check-ins.
          </p>
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="back" value={`/join/${code}`} />
          <button className={primaryButton}>Join group</button>
        </form>
      ) : (
        <>
          <h1 className="text-2xl font-bold">Invite link not valid</h1>
          <p className="opacity-70">It may have been reset. Ask for a new link.</p>
          <Link href="/groups" className="underline">
            Go to groups
          </Link>
        </>
      )}
    </div>
  );
}
