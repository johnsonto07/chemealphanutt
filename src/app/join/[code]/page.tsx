import Link from "next/link";
import { redirect } from "next/navigation";
import SubmitButton from "@/components/SubmitButton";
import Notice from "@/components/Notice";
import GroupCover from "@/components/GroupCover";
import Wordmark from "@/components/Wordmark";
import { joinGroup } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { primaryButton, secondaryButton } from "@/components/ui";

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
  const group = (data as { id: string; name: string; member_count: number; banner: string | null }[] | null)?.[0];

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
      <p className="flex h-11 items-center">
        <Wordmark className="text-[2rem]" />
      </p>
      <Notice error={error} />
      {group ? (
        <form action={joinGroup} className="flex flex-col gap-4">
          <GroupCover banner={group.banner} name={group.name} members={group.member_count} faces={[]} eager />
          <h1 className="text-2xl font-bold">Join {group.name}?</h1>
          <p className="text-muted">
            {group.member_count} {group.member_count === 1 ? "person is" : "people are"} in this
            group. They&apos;ll be able to see your classes and check-ins.
          </p>
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="back" value={`/join/${code}`} />
          <SubmitButton className={primaryButton} pendingText="Joining…">
            Join group
          </SubmitButton>
        </form>
      ) : (
        <>
          <h1 className="text-2xl font-bold">Invite link not valid</h1>
          <p className="text-muted">It may have been reset. Ask for a new link.</p>
          <Link href="/profile/groups" className={secondaryButton}>
            Go to groups
          </Link>
        </>
      )}
    </div>
  );
}
