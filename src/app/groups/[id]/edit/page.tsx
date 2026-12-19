import Link from "next/link";
import GroupCover from "@/components/GroupCover";
import { ChevronRight, ImageIcon } from "@/components/icons";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { input, label, primaryButton } from "@/components/ui";
import { updateGroup } from "@/app/actions";
import { requireOwnGroup } from "@/lib/ownGroup";

export default async function EditGroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const group = await requireOwnGroup(id);
  const bannerHref = `/groups/${id}/banner`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Edit group" back={{ href: `/groups/${id}`, label: group.name }} />
      <Notice error={error} />

      <GroupCover banner={group.banner} name={group.name} members={group.members} faces={group.faces} eager>
        <Link
          href={bannerHref}
          aria-label="Change banner"
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm"
        >
          <ImageIcon className="h-5 w-5" />
        </Link>
      </GroupCover>

      <form action={updateGroup} className="flex flex-col gap-6">
        <input type="hidden" name="group_id" value={id} />
        <input type="hidden" name="back" value={`/groups/${id}/edit`} />
        <label className="flex flex-col gap-2">
          <span className={label}>Group name</span>
          <input name="name" required maxLength={40} defaultValue={group.name} className={input} autoComplete="off" />
        </label>

        <Link href={bannerHref} className="flex min-h-14 items-center gap-3 border-y border-line">
          <ImageIcon className="h-6 w-6 text-muted" />
          <span className="flex-1 font-medium">Change banner</span>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>

        <SubmitButton className={primaryButton} pendingText="Saving…">
          Save
        </SubmitButton>
      </form>
    </div>
  );
}
